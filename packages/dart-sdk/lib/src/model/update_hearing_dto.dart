//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'update_hearing_dto.g.dart';

/// UpdateHearingDto
///
/// Properties:
/// * [hearingDate] - Hearing date
/// * [venue] - Hearing venue
/// * [panelMembers] - Panel members (array of names/roles)
/// * [decision] - Decision
/// * [decisionRationale] - Decision rationale
@BuiltValue()
abstract class UpdateHearingDto
    implements Built<UpdateHearingDto, UpdateHearingDtoBuilder> {
  /// Hearing date
  @BuiltValueField(wireName: r'hearing_date')
  String? get hearingDate;

  /// Hearing venue
  @BuiltValueField(wireName: r'venue')
  String? get venue;

  /// Panel members (array of names/roles)
  @BuiltValueField(wireName: r'panel_members')
  BuiltList<String>? get panelMembers;

  /// Decision
  @BuiltValueField(wireName: r'decision')
  String? get decision;

  /// Decision rationale
  @BuiltValueField(wireName: r'decision_rationale')
  String? get decisionRationale;

  UpdateHearingDto._();

  factory UpdateHearingDto([void updates(UpdateHearingDtoBuilder b)]) =
      _$UpdateHearingDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UpdateHearingDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UpdateHearingDto> get serializer =>
      _$UpdateHearingDtoSerializer();
}

class _$UpdateHearingDtoSerializer
    implements PrimitiveSerializer<UpdateHearingDto> {
  @override
  final Iterable<Type> types = const [UpdateHearingDto, _$UpdateHearingDto];

  @override
  final String wireName = r'UpdateHearingDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UpdateHearingDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.hearingDate != null) {
      yield r'hearing_date';
      yield serializers.serialize(
        object.hearingDate,
        specifiedType: const FullType(String),
      );
    }
    if (object.venue != null) {
      yield r'venue';
      yield serializers.serialize(
        object.venue,
        specifiedType: const FullType(String),
      );
    }
    if (object.panelMembers != null) {
      yield r'panel_members';
      yield serializers.serialize(
        object.panelMembers,
        specifiedType: const FullType(BuiltList, [FullType(String)]),
      );
    }
    if (object.decision != null) {
      yield r'decision';
      yield serializers.serialize(
        object.decision,
        specifiedType: const FullType(String),
      );
    }
    if (object.decisionRationale != null) {
      yield r'decision_rationale';
      yield serializers.serialize(
        object.decisionRationale,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    UpdateHearingDto object, {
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
    required UpdateHearingDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'hearing_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.hearingDate = valueDes;
          break;
        case r'venue':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.venue = valueDes;
          break;
        case r'panel_members':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.panelMembers.replace(valueDes);
          break;
        case r'decision':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.decision = valueDes;
          break;
        case r'decision_rationale':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.decisionRationale = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UpdateHearingDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UpdateHearingDtoBuilder();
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
