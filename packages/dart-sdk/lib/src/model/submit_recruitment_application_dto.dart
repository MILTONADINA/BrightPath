//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'submit_recruitment_application_dto.g.dart';

/// SubmitRecruitmentApplicationDto
///
/// Properties:
/// * [intentId] - Client intent id; a replay returns the same application.
/// * [fields] - Allowlisted application fields only (full_name, contact_email, contact_phone, employment_history, qualifications, availability, cv_file_ref).
@BuiltValue()
abstract class SubmitRecruitmentApplicationDto
    implements
        Built<
          SubmitRecruitmentApplicationDto,
          SubmitRecruitmentApplicationDtoBuilder
        > {
  /// Client intent id; a replay returns the same application.
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Allowlisted application fields only (full_name, contact_email, contact_phone, employment_history, qualifications, availability, cv_file_ref).
  @BuiltValueField(wireName: r'fields')
  BuiltMap<String, JsonObject?> get fields;

  SubmitRecruitmentApplicationDto._();

  factory SubmitRecruitmentApplicationDto([
    void updates(SubmitRecruitmentApplicationDtoBuilder b),
  ]) = _$SubmitRecruitmentApplicationDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SubmitRecruitmentApplicationDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SubmitRecruitmentApplicationDto> get serializer =>
      _$SubmitRecruitmentApplicationDtoSerializer();
}

class _$SubmitRecruitmentApplicationDtoSerializer
    implements PrimitiveSerializer<SubmitRecruitmentApplicationDto> {
  @override
  final Iterable<Type> types = const [
    SubmitRecruitmentApplicationDto,
    _$SubmitRecruitmentApplicationDto,
  ];

  @override
  final String wireName = r'SubmitRecruitmentApplicationDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SubmitRecruitmentApplicationDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'fields';
    yield serializers.serialize(
      object.fields,
      specifiedType: const FullType(BuiltMap, [
        FullType(String),
        FullType.nullable(JsonObject),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    SubmitRecruitmentApplicationDto object, {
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
    required SubmitRecruitmentApplicationDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'fields':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltMap, [
                      FullType(String),
                      FullType.nullable(JsonObject),
                    ]),
                  )
                  as BuiltMap<String, JsonObject?>;
          result.fields.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SubmitRecruitmentApplicationDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SubmitRecruitmentApplicationDtoBuilder();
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
