//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/learner_membership_correction_view_dto.dart';
import 'package:brightpath_api/src/model/learner_membership_history_membership_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/learner_membership_decision_view_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'learner_membership_history_dto.g.dart';

/// LearnerMembershipHistoryDto
///
/// Properties:
/// * [memberships]
/// * [membershipsComplete]
/// * [decisions]
/// * [corrections]
/// * [correctionsComplete]
/// * [nextCursor]
/// * [complete]
@BuiltValue()
abstract class LearnerMembershipHistoryDto
    implements
        Built<LearnerMembershipHistoryDto, LearnerMembershipHistoryDtoBuilder> {
  @BuiltValueField(wireName: r'memberships')
  BuiltList<LearnerMembershipHistoryMembershipDto> get memberships;

  @BuiltValueField(wireName: r'memberships_complete')
  bool get membershipsComplete;

  @BuiltValueField(wireName: r'decisions')
  BuiltList<LearnerMembershipDecisionViewDto> get decisions;

  @BuiltValueField(wireName: r'corrections')
  BuiltList<LearnerMembershipCorrectionViewDto> get corrections;

  @BuiltValueField(wireName: r'corrections_complete')
  bool get correctionsComplete;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  @BuiltValueField(wireName: r'complete')
  bool get complete;

  LearnerMembershipHistoryDto._();

  factory LearnerMembershipHistoryDto([
    void updates(LearnerMembershipHistoryDtoBuilder b),
  ]) = _$LearnerMembershipHistoryDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LearnerMembershipHistoryDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LearnerMembershipHistoryDto> get serializer =>
      _$LearnerMembershipHistoryDtoSerializer();
}

class _$LearnerMembershipHistoryDtoSerializer
    implements PrimitiveSerializer<LearnerMembershipHistoryDto> {
  @override
  final Iterable<Type> types = const [
    LearnerMembershipHistoryDto,
    _$LearnerMembershipHistoryDto,
  ];

  @override
  final String wireName = r'LearnerMembershipHistoryDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LearnerMembershipHistoryDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'memberships';
    yield serializers.serialize(
      object.memberships,
      specifiedType: const FullType(BuiltList, [
        FullType(LearnerMembershipHistoryMembershipDto),
      ]),
    );
    yield r'memberships_complete';
    yield serializers.serialize(
      object.membershipsComplete,
      specifiedType: const FullType(bool),
    );
    yield r'decisions';
    yield serializers.serialize(
      object.decisions,
      specifiedType: const FullType(BuiltList, [
        FullType(LearnerMembershipDecisionViewDto),
      ]),
    );
    yield r'corrections';
    yield serializers.serialize(
      object.corrections,
      specifiedType: const FullType(BuiltList, [
        FullType(LearnerMembershipCorrectionViewDto),
      ]),
    );
    yield r'corrections_complete';
    yield serializers.serialize(
      object.correctionsComplete,
      specifiedType: const FullType(bool),
    );
    yield r'next_cursor';
    yield object.nextCursor == null
        ? null
        : serializers.serialize(
            object.nextCursor,
            specifiedType: const FullType.nullable(String),
          );
    yield r'complete';
    yield serializers.serialize(
      object.complete,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LearnerMembershipHistoryDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(
      serializers,
      object,
      specifiedType: specifiedType,
    ).toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required LearnerMembershipHistoryDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'memberships':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(LearnerMembershipHistoryMembershipDto),
                    ]),
                  )
                  as BuiltList<LearnerMembershipHistoryMembershipDto>;
          result.memberships.replace(valueDes);
          break;
        case r'memberships_complete':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.membershipsComplete = valueDes;
          break;
        case r'decisions':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(LearnerMembershipDecisionViewDto),
                    ]),
                  )
                  as BuiltList<LearnerMembershipDecisionViewDto>;
          result.decisions.replace(valueDes);
          break;
        case r'corrections':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(LearnerMembershipCorrectionViewDto),
                    ]),
                  )
                  as BuiltList<LearnerMembershipCorrectionViewDto>;
          result.corrections.replace(valueDes);
          break;
        case r'corrections_complete':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.correctionsComplete = valueDes;
          break;
        case r'next_cursor':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.nextCursor = valueDes;
          break;
        case r'complete':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.complete = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LearnerMembershipHistoryDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LearnerMembershipHistoryDtoBuilder();
    final serializedList = (serialized as Iterable<Object?>).toList();
    final unhandled = <Object?>[];
    _deserializeProperties(
      serializers,
      serialized,
      specifiedType: specifiedType,
      serializedList: serializedList,
      unhandled: unhandled,
      result: result,
    );
    return result.build();
  }
}
