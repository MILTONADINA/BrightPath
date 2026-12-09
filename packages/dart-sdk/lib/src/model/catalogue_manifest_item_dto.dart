//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'catalogue_manifest_item_dto.g.dart';

/// CatalogueManifestItemDto
///
/// Properties:
/// * [kind]
/// * [id]
/// * [reviewed] - Review decision recorded for this item in the closure
/// * [dependsOn] - Course or programme keys this item depends on, all in the manifest
@BuiltValue()
abstract class CatalogueManifestItemDto
    implements
        Built<CatalogueManifestItemDto, CatalogueManifestItemDtoBuilder> {
  @BuiltValueField(wireName: r'kind')
  CatalogueManifestItemDtoKindEnum get kind;
  // enum kindEnum {  course,  programme,  };

  @BuiltValueField(wireName: r'id')
  String get id;

  /// Review decision recorded for this item in the closure
  @BuiltValueField(wireName: r'reviewed')
  bool get reviewed;

  /// Course or programme keys this item depends on, all in the manifest
  @BuiltValueField(wireName: r'depends_on')
  BuiltList<String> get dependsOn;

  CatalogueManifestItemDto._();

  factory CatalogueManifestItemDto([
    void updates(CatalogueManifestItemDtoBuilder b),
  ]) = _$CatalogueManifestItemDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CatalogueManifestItemDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CatalogueManifestItemDto> get serializer =>
      _$CatalogueManifestItemDtoSerializer();
}

class _$CatalogueManifestItemDtoSerializer
    implements PrimitiveSerializer<CatalogueManifestItemDto> {
  @override
  final Iterable<Type> types = const [
    CatalogueManifestItemDto,
    _$CatalogueManifestItemDto,
  ];

  @override
  final String wireName = r'CatalogueManifestItemDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CatalogueManifestItemDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(CatalogueManifestItemDtoKindEnum),
    );
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'reviewed';
    yield serializers.serialize(
      object.reviewed,
      specifiedType: const FullType(bool),
    );
    yield r'depends_on';
    yield serializers.serialize(
      object.dependsOn,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CatalogueManifestItemDto object, {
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
    required CatalogueManifestItemDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      CatalogueManifestItemDtoKindEnum,
                    ),
                  )
                  as CatalogueManifestItemDtoKindEnum;
          result.kind = valueDes;
          break;
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'reviewed':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.reviewed = valueDes;
          break;
        case r'depends_on':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.dependsOn.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CatalogueManifestItemDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CatalogueManifestItemDtoBuilder();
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

class CatalogueManifestItemDtoKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'course')
  static const CatalogueManifestItemDtoKindEnum course =
      _$catalogueManifestItemDtoKindEnum_course;
  @BuiltValueEnumConst(wireName: r'programme')
  static const CatalogueManifestItemDtoKindEnum programme =
      _$catalogueManifestItemDtoKindEnum_programme;

  static Serializer<CatalogueManifestItemDtoKindEnum> get serializer =>
      _$catalogueManifestItemDtoKindEnumSerializer;

  const CatalogueManifestItemDtoKindEnum._(String name) : super(name);

  static BuiltSet<CatalogueManifestItemDtoKindEnum> get values =>
      _$catalogueManifestItemDtoKindEnumValues;
  static CatalogueManifestItemDtoKindEnum valueOf(String name) =>
      _$catalogueManifestItemDtoKindEnumValueOf(name);
}
