//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'capability_catalogue_item_dto.g.dart';

/// CapabilityCatalogueItemDto
///
/// Properties:
/// * [capability]
/// * [label]
/// * [group]
/// * [secondFactor]
/// * [forbiddenBeside] - Capabilities one person may not also hold
@BuiltValue()
abstract class CapabilityCatalogueItemDto
    implements
        Built<CapabilityCatalogueItemDto, CapabilityCatalogueItemDtoBuilder> {
  @BuiltValueField(wireName: r'capability')
  String get capability;

  @BuiltValueField(wireName: r'label')
  String get label;

  @BuiltValueField(wireName: r'group')
  String get group;

  @BuiltValueField(wireName: r'second_factor')
  CapabilityCatalogueItemDtoSecondFactorEnum get secondFactor;
  // enum secondFactorEnum {  NONE,  REQUIRED,  };

  /// Capabilities one person may not also hold
  @BuiltValueField(wireName: r'forbidden_beside')
  BuiltList<String> get forbiddenBeside;

  CapabilityCatalogueItemDto._();

  factory CapabilityCatalogueItemDto(
          [void updates(CapabilityCatalogueItemDtoBuilder b)]) =
      _$CapabilityCatalogueItemDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CapabilityCatalogueItemDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CapabilityCatalogueItemDto> get serializer =>
      _$CapabilityCatalogueItemDtoSerializer();
}

class _$CapabilityCatalogueItemDtoSerializer
    implements PrimitiveSerializer<CapabilityCatalogueItemDto> {
  @override
  final Iterable<Type> types = const [
    CapabilityCatalogueItemDto,
    _$CapabilityCatalogueItemDto
  ];

  @override
  final String wireName = r'CapabilityCatalogueItemDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CapabilityCatalogueItemDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'capability';
    yield serializers.serialize(
      object.capability,
      specifiedType: const FullType(String),
    );
    yield r'label';
    yield serializers.serialize(
      object.label,
      specifiedType: const FullType(String),
    );
    yield r'group';
    yield serializers.serialize(
      object.group,
      specifiedType: const FullType(String),
    );
    yield r'second_factor';
    yield serializers.serialize(
      object.secondFactor,
      specifiedType: const FullType(CapabilityCatalogueItemDtoSecondFactorEnum),
    );
    yield r'forbidden_beside';
    yield serializers.serialize(
      object.forbiddenBeside,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CapabilityCatalogueItemDto object, {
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
    required CapabilityCatalogueItemDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'capability':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.capability = valueDes;
          break;
        case r'label':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.label = valueDes;
          break;
        case r'group':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.group = valueDes;
          break;
        case r'second_factor':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(CapabilityCatalogueItemDtoSecondFactorEnum),
          ) as CapabilityCatalogueItemDtoSecondFactorEnum;
          result.secondFactor = valueDes;
          break;
        case r'forbidden_beside':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltList, [FullType(String)]),
          ) as BuiltList<String>;
          result.forbiddenBeside.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CapabilityCatalogueItemDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CapabilityCatalogueItemDtoBuilder();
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

class CapabilityCatalogueItemDtoSecondFactorEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'NONE')
  static const CapabilityCatalogueItemDtoSecondFactorEnum NONE =
      _$capabilityCatalogueItemDtoSecondFactorEnum_NONE;
  @BuiltValueEnumConst(wireName: r'REQUIRED')
  static const CapabilityCatalogueItemDtoSecondFactorEnum REQUIRED =
      _$capabilityCatalogueItemDtoSecondFactorEnum_REQUIRED;

  static Serializer<CapabilityCatalogueItemDtoSecondFactorEnum>
      get serializer => _$capabilityCatalogueItemDtoSecondFactorEnumSerializer;

  const CapabilityCatalogueItemDtoSecondFactorEnum._(String name) : super(name);

  static BuiltSet<CapabilityCatalogueItemDtoSecondFactorEnum> get values =>
      _$capabilityCatalogueItemDtoSecondFactorEnumValues;
  static CapabilityCatalogueItemDtoSecondFactorEnum valueOf(String name) =>
      _$capabilityCatalogueItemDtoSecondFactorEnumValueOf(name);
}
