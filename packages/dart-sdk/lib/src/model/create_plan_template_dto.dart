//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_plan_template_dto.g.dart';

/// CreatePlanTemplateDto
///
/// Properties:
/// * [name] - Plan template name
/// * [version] - Template version
/// * [status] - Template status
/// * [features] - Feature flags and limits
/// * [parameters] - Plan parameters
/// * [pricing] - Pricing configuration
/// * [currency] - Currency of the amounts. With features it is theirs; a plan priced by seats alone must name it.
@BuiltValue()
abstract class CreatePlanTemplateDto
    implements Built<CreatePlanTemplateDto, CreatePlanTemplateDtoBuilder> {
  /// Plan template name
  @BuiltValueField(wireName: r'name')
  String get name;

  /// Template version
  @BuiltValueField(wireName: r'version')
  num? get version;

  /// Template status
  @BuiltValueField(wireName: r'status')
  CreatePlanTemplateDtoStatusEnum? get status;
  // enum statusEnum {  draft,  active,  archived,  };

  /// Feature flags and limits
  @BuiltValueField(wireName: r'features')
  JsonObject? get features;

  /// Plan parameters
  @BuiltValueField(wireName: r'parameters')
  JsonObject? get parameters;

  /// Pricing configuration
  @BuiltValueField(wireName: r'pricing')
  JsonObject? get pricing;

  /// Currency of the amounts. With features it is theirs; a plan priced by seats alone must name it.
  @BuiltValueField(wireName: r'currency')
  String? get currency;

  CreatePlanTemplateDto._();

  factory CreatePlanTemplateDto(
      [void updates(CreatePlanTemplateDtoBuilder b)]) = _$CreatePlanTemplateDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreatePlanTemplateDtoBuilder b) => b
    ..version = 1
    ..status = CreatePlanTemplateDtoStatusEnum.valueOf('draft');

  @BuiltValueSerializer(custom: true)
  static Serializer<CreatePlanTemplateDto> get serializer =>
      _$CreatePlanTemplateDtoSerializer();
}

class _$CreatePlanTemplateDtoSerializer
    implements PrimitiveSerializer<CreatePlanTemplateDto> {
  @override
  final Iterable<Type> types = const [
    CreatePlanTemplateDto,
    _$CreatePlanTemplateDto
  ];

  @override
  final String wireName = r'CreatePlanTemplateDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreatePlanTemplateDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'name';
    yield serializers.serialize(
      object.name,
      specifiedType: const FullType(String),
    );
    if (object.version != null) {
      yield r'version';
      yield serializers.serialize(
        object.version,
        specifiedType: const FullType(num),
      );
    }
    if (object.status != null) {
      yield r'status';
      yield serializers.serialize(
        object.status,
        specifiedType: const FullType(CreatePlanTemplateDtoStatusEnum),
      );
    }
    if (object.features != null) {
      yield r'features';
      yield serializers.serialize(
        object.features,
        specifiedType: const FullType(JsonObject),
      );
    }
    if (object.parameters != null) {
      yield r'parameters';
      yield serializers.serialize(
        object.parameters,
        specifiedType: const FullType(JsonObject),
      );
    }
    if (object.pricing != null) {
      yield r'pricing';
      yield serializers.serialize(
        object.pricing,
        specifiedType: const FullType(JsonObject),
      );
    }
    if (object.currency != null) {
      yield r'currency';
      yield serializers.serialize(
        object.currency,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CreatePlanTemplateDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required CreatePlanTemplateDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'name':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.name = valueDes;
          break;
        case r'version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.version = valueDes;
          break;
        case r'status':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(CreatePlanTemplateDtoStatusEnum),
          ) as CreatePlanTemplateDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'features':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(JsonObject),
          ) as JsonObject;
          result.features = valueDes;
          break;
        case r'parameters':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(JsonObject),
          ) as JsonObject;
          result.parameters = valueDes;
          break;
        case r'pricing':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(JsonObject),
          ) as JsonObject;
          result.pricing = valueDes;
          break;
        case r'currency':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.currency = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreatePlanTemplateDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreatePlanTemplateDtoBuilder();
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

class CreatePlanTemplateDtoStatusEnum extends EnumClass {
  /// Template status
  @BuiltValueEnumConst(wireName: r'draft')
  static const CreatePlanTemplateDtoStatusEnum draft =
      _$createPlanTemplateDtoStatusEnum_draft;

  /// Template status
  @BuiltValueEnumConst(wireName: r'active')
  static const CreatePlanTemplateDtoStatusEnum active =
      _$createPlanTemplateDtoStatusEnum_active;

  /// Template status
  @BuiltValueEnumConst(wireName: r'archived')
  static const CreatePlanTemplateDtoStatusEnum archived =
      _$createPlanTemplateDtoStatusEnum_archived;

  static Serializer<CreatePlanTemplateDtoStatusEnum> get serializer =>
      _$createPlanTemplateDtoStatusEnumSerializer;

  const CreatePlanTemplateDtoStatusEnum._(String name) : super(name);

  static BuiltSet<CreatePlanTemplateDtoStatusEnum> get values =>
      _$createPlanTemplateDtoStatusEnumValues;
  static CreatePlanTemplateDtoStatusEnum valueOf(String name) =>
      _$createPlanTemplateDtoStatusEnumValueOf(name);
}
