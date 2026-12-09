//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'advanced_overview_scope_dto.g.dart';

/// AdvancedOverviewScopeDto
///
/// Properties:
/// * [level]
/// * [organizationId]
@BuiltValue()
abstract class AdvancedOverviewScopeDto
    implements
        Built<AdvancedOverviewScopeDto, AdvancedOverviewScopeDtoBuilder> {
  @BuiltValueField(wireName: r'level')
  AdvancedOverviewScopeDtoLevelEnum get level;
  // enum levelEnum {  organization,  tenant,  };

  @BuiltValueField(wireName: r'organizationId')
  String? get organizationId;

  AdvancedOverviewScopeDto._();

  factory AdvancedOverviewScopeDto([
    void updates(AdvancedOverviewScopeDtoBuilder b),
  ]) = _$AdvancedOverviewScopeDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AdvancedOverviewScopeDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AdvancedOverviewScopeDto> get serializer =>
      _$AdvancedOverviewScopeDtoSerializer();
}

class _$AdvancedOverviewScopeDtoSerializer
    implements PrimitiveSerializer<AdvancedOverviewScopeDto> {
  @override
  final Iterable<Type> types = const [
    AdvancedOverviewScopeDto,
    _$AdvancedOverviewScopeDto,
  ];

  @override
  final String wireName = r'AdvancedOverviewScopeDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AdvancedOverviewScopeDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'level';
    yield serializers.serialize(
      object.level,
      specifiedType: const FullType(AdvancedOverviewScopeDtoLevelEnum),
    );
    yield r'organizationId';
    yield object.organizationId == null
        ? null
        : serializers.serialize(
            object.organizationId,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    AdvancedOverviewScopeDto object, {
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
    required AdvancedOverviewScopeDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'level':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AdvancedOverviewScopeDtoLevelEnum,
                    ),
                  )
                  as AdvancedOverviewScopeDtoLevelEnum;
          result.level = valueDes;
          break;
        case r'organizationId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.organizationId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AdvancedOverviewScopeDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AdvancedOverviewScopeDtoBuilder();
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

class AdvancedOverviewScopeDtoLevelEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'organization')
  static const AdvancedOverviewScopeDtoLevelEnum organization =
      _$advancedOverviewScopeDtoLevelEnum_organization;
  @BuiltValueEnumConst(wireName: r'tenant')
  static const AdvancedOverviewScopeDtoLevelEnum tenant =
      _$advancedOverviewScopeDtoLevelEnum_tenant;

  static Serializer<AdvancedOverviewScopeDtoLevelEnum> get serializer =>
      _$advancedOverviewScopeDtoLevelEnumSerializer;

  const AdvancedOverviewScopeDtoLevelEnum._(String name) : super(name);

  static BuiltSet<AdvancedOverviewScopeDtoLevelEnum> get values =>
      _$advancedOverviewScopeDtoLevelEnumValues;
  static AdvancedOverviewScopeDtoLevelEnum valueOf(String name) =>
      _$advancedOverviewScopeDtoLevelEnumValueOf(name);
}
