//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'update_plan_template_dto.g.dart';

/// UpdatePlanTemplateDto
///
/// Properties:
/// * [name] - Plan template name
/// * [version] - Template version
/// * [status] - Template status
/// * [features] - Feature flags and limits
/// * [parameters] - Plan parameters
/// * [pricing] - Pricing configuration
/// * [currency] - Only with a new amount, and only for a plan with no feature
@BuiltValue()
abstract class UpdatePlanTemplateDto
    implements Built<UpdatePlanTemplateDto, UpdatePlanTemplateDtoBuilder> {
  /// Plan template name
  @BuiltValueField(wireName: r'name')
  String? get name;

  /// Template version
  @BuiltValueField(wireName: r'version')
  num? get version;

  /// Template status
  @BuiltValueField(wireName: r'status')
  UpdatePlanTemplateDtoStatusEnum? get status;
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

  /// Only with a new amount, and only for a plan with no feature
  @BuiltValueField(wireName: r'currency')
  String? get currency;

  UpdatePlanTemplateDto._();

  factory UpdatePlanTemplateDto(
      [void updates(UpdatePlanTemplateDtoBuilder b)]) = _$UpdatePlanTemplateDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UpdatePlanTemplateDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UpdatePlanTemplateDto> get serializer =>
      _$UpdatePlanTemplateDtoSerializer();
}

class _$UpdatePlanTemplateDtoSerializer
    implements PrimitiveSerializer<UpdatePlanTemplateDto> {
  @override
  final Iterable<Type> types = const [
    UpdatePlanTemplateDto,
    _$UpdatePlanTemplateDto
  ];

  @override
  final String wireName = r'UpdatePlanTemplateDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UpdatePlanTemplateDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.name != null) {
      yield r'name';
      yield serializers.serialize(
        object.name,
        specifiedType: const FullType(String),
      );
    }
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
        specifiedType: const FullType(UpdatePlanTemplateDtoStatusEnum),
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
    UpdatePlanTemplateDto object, {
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
    required UpdatePlanTemplateDtoBuilder result,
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
            specifiedType: const FullType(UpdatePlanTemplateDtoStatusEnum),
          ) as UpdatePlanTemplateDtoStatusEnum;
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
  UpdatePlanTemplateDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UpdatePlanTemplateDtoBuilder();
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

class UpdatePlanTemplateDtoStatusEnum extends EnumClass {
  /// Template status
  @BuiltValueEnumConst(wireName: r'draft')
  static const UpdatePlanTemplateDtoStatusEnum draft =
      _$updatePlanTemplateDtoStatusEnum_draft;

  /// Template status
  @BuiltValueEnumConst(wireName: r'active')
  static const UpdatePlanTemplateDtoStatusEnum active =
      _$updatePlanTemplateDtoStatusEnum_active;

  /// Template status
  @BuiltValueEnumConst(wireName: r'archived')
  static const UpdatePlanTemplateDtoStatusEnum archived =
      _$updatePlanTemplateDtoStatusEnum_archived;

  static Serializer<UpdatePlanTemplateDtoStatusEnum> get serializer =>
      _$updatePlanTemplateDtoStatusEnumSerializer;

  const UpdatePlanTemplateDtoStatusEnum._(String name) : super(name);

  static BuiltSet<UpdatePlanTemplateDtoStatusEnum> get values =>
      _$updatePlanTemplateDtoStatusEnumValues;
  static UpdatePlanTemplateDtoStatusEnum valueOf(String name) =>
      _$updatePlanTemplateDtoStatusEnumValueOf(name);
}
