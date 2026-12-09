//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_progress_rule_dto.g.dart';

/// CreateProgressRuleDto
///
/// Properties:
/// * [intentId] - Idempotency key
/// * [programmeId] - Programme the rule governs
/// * [frequencyDays] - Check-in interval in days, set by the programme
/// * [minimumAudience] - Minimum audience the progress record may be disclosed to
@BuiltValue()
abstract class CreateProgressRuleDto
    implements Built<CreateProgressRuleDto, CreateProgressRuleDtoBuilder> {
  /// Idempotency key
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Programme the rule governs
  @BuiltValueField(wireName: r'programme_id')
  String get programmeId;

  /// Check-in interval in days, set by the programme
  @BuiltValueField(wireName: r'frequency_days')
  num get frequencyDays;

  /// Minimum audience the progress record may be disclosed to
  @BuiltValueField(wireName: r'minimum_audience')
  BuiltList<CreateProgressRuleDtoMinimumAudienceEnum> get minimumAudience;
  // enum minimumAudienceEnum {  student_self,  supervisor_assigned,  };

  CreateProgressRuleDto._();

  factory CreateProgressRuleDto([
    void updates(CreateProgressRuleDtoBuilder b),
  ]) = _$CreateProgressRuleDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateProgressRuleDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateProgressRuleDto> get serializer =>
      _$CreateProgressRuleDtoSerializer();
}

class _$CreateProgressRuleDtoSerializer
    implements PrimitiveSerializer<CreateProgressRuleDto> {
  @override
  final Iterable<Type> types = const [
    CreateProgressRuleDto,
    _$CreateProgressRuleDto,
  ];

  @override
  final String wireName = r'CreateProgressRuleDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateProgressRuleDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'programme_id';
    yield serializers.serialize(
      object.programmeId,
      specifiedType: const FullType(String),
    );
    yield r'frequency_days';
    yield serializers.serialize(
      object.frequencyDays,
      specifiedType: const FullType(num),
    );
    yield r'minimum_audience';
    yield serializers.serialize(
      object.minimumAudience,
      specifiedType: const FullType(BuiltList, [
        FullType(CreateProgressRuleDtoMinimumAudienceEnum),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateProgressRuleDto object, {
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
    required CreateProgressRuleDtoBuilder result,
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
        case r'programme_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.programmeId = valueDes;
          break;
        case r'frequency_days':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.frequencyDays = valueDes;
          break;
        case r'minimum_audience':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(CreateProgressRuleDtoMinimumAudienceEnum),
                    ]),
                  )
                  as BuiltList<CreateProgressRuleDtoMinimumAudienceEnum>;
          result.minimumAudience.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateProgressRuleDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateProgressRuleDtoBuilder();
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

class CreateProgressRuleDtoMinimumAudienceEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'student_self')
  static const CreateProgressRuleDtoMinimumAudienceEnum studentSelf =
      _$createProgressRuleDtoMinimumAudienceEnum_studentSelf;
  @BuiltValueEnumConst(wireName: r'supervisor_assigned')
  static const CreateProgressRuleDtoMinimumAudienceEnum supervisorAssigned =
      _$createProgressRuleDtoMinimumAudienceEnum_supervisorAssigned;

  static Serializer<CreateProgressRuleDtoMinimumAudienceEnum> get serializer =>
      _$createProgressRuleDtoMinimumAudienceEnumSerializer;

  const CreateProgressRuleDtoMinimumAudienceEnum._(String name) : super(name);

  static BuiltSet<CreateProgressRuleDtoMinimumAudienceEnum> get values =>
      _$createProgressRuleDtoMinimumAudienceEnumValues;
  static CreateProgressRuleDtoMinimumAudienceEnum valueOf(String name) =>
      _$createProgressRuleDtoMinimumAudienceEnumValueOf(name);
}
