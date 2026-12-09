//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'update_validation_rules_dto.g.dart';

/// UpdateValidationRulesDto
///
/// Properties:
/// * [studentIdFormat]
/// * [employeeNumberFormat]
/// * [admissionNumberFormat]
/// * [passwordRules]
/// * [phoneFormat]
/// * [emailDomainValidation]
@BuiltValue()
abstract class UpdateValidationRulesDto
    implements
        Built<UpdateValidationRulesDto, UpdateValidationRulesDtoBuilder> {
  @BuiltValueField(wireName: r'student_id_format')
  BuiltMap<String, JsonObject?>? get studentIdFormat;

  @BuiltValueField(wireName: r'employee_number_format')
  BuiltMap<String, JsonObject?>? get employeeNumberFormat;

  @BuiltValueField(wireName: r'admission_number_format')
  BuiltMap<String, JsonObject?>? get admissionNumberFormat;

  @BuiltValueField(wireName: r'password_rules')
  BuiltMap<String, JsonObject?>? get passwordRules;

  @BuiltValueField(wireName: r'phone_format')
  BuiltMap<String, JsonObject?>? get phoneFormat;

  @BuiltValueField(wireName: r'email_domain_validation')
  BuiltMap<String, JsonObject?>? get emailDomainValidation;

  UpdateValidationRulesDto._();

  factory UpdateValidationRulesDto([
    void updates(UpdateValidationRulesDtoBuilder b),
  ]) = _$UpdateValidationRulesDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UpdateValidationRulesDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UpdateValidationRulesDto> get serializer =>
      _$UpdateValidationRulesDtoSerializer();
}

class _$UpdateValidationRulesDtoSerializer
    implements PrimitiveSerializer<UpdateValidationRulesDto> {
  @override
  final Iterable<Type> types = const [
    UpdateValidationRulesDto,
    _$UpdateValidationRulesDto,
  ];

  @override
  final String wireName = r'UpdateValidationRulesDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UpdateValidationRulesDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.studentIdFormat != null) {
      yield r'student_id_format';
      yield serializers.serialize(
        object.studentIdFormat,
        specifiedType: const FullType(BuiltMap, [
          FullType(String),
          FullType.nullable(JsonObject),
        ]),
      );
    }
    if (object.employeeNumberFormat != null) {
      yield r'employee_number_format';
      yield serializers.serialize(
        object.employeeNumberFormat,
        specifiedType: const FullType(BuiltMap, [
          FullType(String),
          FullType.nullable(JsonObject),
        ]),
      );
    }
    if (object.admissionNumberFormat != null) {
      yield r'admission_number_format';
      yield serializers.serialize(
        object.admissionNumberFormat,
        specifiedType: const FullType(BuiltMap, [
          FullType(String),
          FullType.nullable(JsonObject),
        ]),
      );
    }
    if (object.passwordRules != null) {
      yield r'password_rules';
      yield serializers.serialize(
        object.passwordRules,
        specifiedType: const FullType(BuiltMap, [
          FullType(String),
          FullType.nullable(JsonObject),
        ]),
      );
    }
    if (object.phoneFormat != null) {
      yield r'phone_format';
      yield serializers.serialize(
        object.phoneFormat,
        specifiedType: const FullType(BuiltMap, [
          FullType(String),
          FullType.nullable(JsonObject),
        ]),
      );
    }
    if (object.emailDomainValidation != null) {
      yield r'email_domain_validation';
      yield serializers.serialize(
        object.emailDomainValidation,
        specifiedType: const FullType(BuiltMap, [
          FullType(String),
          FullType.nullable(JsonObject),
        ]),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    UpdateValidationRulesDto object, {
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
    required UpdateValidationRulesDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'student_id_format':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltMap, [
                      FullType(String),
                      FullType.nullable(JsonObject),
                    ]),
                  )
                  as BuiltMap<String, JsonObject?>;
          result.studentIdFormat.replace(valueDes);
          break;
        case r'employee_number_format':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltMap, [
                      FullType(String),
                      FullType.nullable(JsonObject),
                    ]),
                  )
                  as BuiltMap<String, JsonObject?>;
          result.employeeNumberFormat.replace(valueDes);
          break;
        case r'admission_number_format':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltMap, [
                      FullType(String),
                      FullType.nullable(JsonObject),
                    ]),
                  )
                  as BuiltMap<String, JsonObject?>;
          result.admissionNumberFormat.replace(valueDes);
          break;
        case r'password_rules':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltMap, [
                      FullType(String),
                      FullType.nullable(JsonObject),
                    ]),
                  )
                  as BuiltMap<String, JsonObject?>;
          result.passwordRules.replace(valueDes);
          break;
        case r'phone_format':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltMap, [
                      FullType(String),
                      FullType.nullable(JsonObject),
                    ]),
                  )
                  as BuiltMap<String, JsonObject?>;
          result.phoneFormat.replace(valueDes);
          break;
        case r'email_domain_validation':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltMap, [
                      FullType(String),
                      FullType.nullable(JsonObject),
                    ]),
                  )
                  as BuiltMap<String, JsonObject?>;
          result.emailDomainValidation.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UpdateValidationRulesDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UpdateValidationRulesDtoBuilder();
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
