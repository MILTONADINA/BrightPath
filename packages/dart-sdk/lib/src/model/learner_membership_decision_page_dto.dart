//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/learner_membership_decision_view_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'learner_membership_decision_page_dto.g.dart';

/// LearnerMembershipDecisionPageDto
///
/// Properties:
/// * [data]
/// * [nextCursor]
/// * [complete] - True when no further page exists
@BuiltValue()
abstract class LearnerMembershipDecisionPageDto
    implements
        Built<
          LearnerMembershipDecisionPageDto,
          LearnerMembershipDecisionPageDtoBuilder
        > {
  @BuiltValueField(wireName: r'data')
  BuiltList<LearnerMembershipDecisionViewDto> get data;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  /// True when no further page exists
  @BuiltValueField(wireName: r'complete')
  bool get complete;

  LearnerMembershipDecisionPageDto._();

  factory LearnerMembershipDecisionPageDto([
    void updates(LearnerMembershipDecisionPageDtoBuilder b),
  ]) = _$LearnerMembershipDecisionPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LearnerMembershipDecisionPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LearnerMembershipDecisionPageDto> get serializer =>
      _$LearnerMembershipDecisionPageDtoSerializer();
}

class _$LearnerMembershipDecisionPageDtoSerializer
    implements PrimitiveSerializer<LearnerMembershipDecisionPageDto> {
  @override
  final Iterable<Type> types = const [
    LearnerMembershipDecisionPageDto,
    _$LearnerMembershipDecisionPageDto,
  ];

  @override
  final String wireName = r'LearnerMembershipDecisionPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LearnerMembershipDecisionPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(LearnerMembershipDecisionViewDto),
      ]),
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
    LearnerMembershipDecisionPageDto object, {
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
    required LearnerMembershipDecisionPageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'data':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(LearnerMembershipDecisionViewDto),
                    ]),
                  )
                  as BuiltList<LearnerMembershipDecisionViewDto>;
          result.data.replace(valueDes);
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
  LearnerMembershipDecisionPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LearnerMembershipDecisionPageDtoBuilder();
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
