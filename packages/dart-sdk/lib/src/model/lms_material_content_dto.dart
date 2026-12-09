//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_material_content_dto.g.dart';

/// LmsMaterialContentDto
///
/// Properties:
/// * [id]
/// * [title]
/// * [description]
/// * [category]
/// * [materialType]
/// * [publicationState]
/// * [projection]
/// * [externalUrl]
/// * [externalResourceState]
/// * [alternativeUrl]
@BuiltValue()
abstract class LmsMaterialContentDto
    implements Built<LmsMaterialContentDto, LmsMaterialContentDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'title')
  String get title;

  @BuiltValueField(wireName: r'description')
  String? get description;

  @BuiltValueField(wireName: r'category')
  String? get category;

  @BuiltValueField(wireName: r'material_type')
  String get materialType;

  @BuiltValueField(wireName: r'publication_state')
  String get publicationState;

  @BuiltValueField(wireName: r'projection')
  LmsMaterialContentDtoProjectionEnum get projection;
  // enum projectionEnum {  summary,  content,  };

  @BuiltValueField(wireName: r'external_url')
  String? get externalUrl;

  @BuiltValueField(wireName: r'external_resource_state')
  LmsMaterialContentDtoExternalResourceStateEnum get externalResourceState;
  // enum externalResourceStateEnum {  available,  unavailable,  none,  };

  @BuiltValueField(wireName: r'alternative_url')
  String? get alternativeUrl;

  LmsMaterialContentDto._();

  factory LmsMaterialContentDto([
    void updates(LmsMaterialContentDtoBuilder b),
  ]) = _$LmsMaterialContentDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsMaterialContentDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsMaterialContentDto> get serializer =>
      _$LmsMaterialContentDtoSerializer();
}

class _$LmsMaterialContentDtoSerializer
    implements PrimitiveSerializer<LmsMaterialContentDto> {
  @override
  final Iterable<Type> types = const [
    LmsMaterialContentDto,
    _$LmsMaterialContentDto,
  ];

  @override
  final String wireName = r'LmsMaterialContentDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsMaterialContentDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'title';
    yield serializers.serialize(
      object.title,
      specifiedType: const FullType(String),
    );
    yield r'description';
    yield object.description == null
        ? null
        : serializers.serialize(
            object.description,
            specifiedType: const FullType.nullable(String),
          );
    yield r'category';
    yield object.category == null
        ? null
        : serializers.serialize(
            object.category,
            specifiedType: const FullType.nullable(String),
          );
    yield r'material_type';
    yield serializers.serialize(
      object.materialType,
      specifiedType: const FullType(String),
    );
    yield r'publication_state';
    yield serializers.serialize(
      object.publicationState,
      specifiedType: const FullType(String),
    );
    yield r'projection';
    yield serializers.serialize(
      object.projection,
      specifiedType: const FullType(LmsMaterialContentDtoProjectionEnum),
    );
    yield r'external_url';
    yield object.externalUrl == null
        ? null
        : serializers.serialize(
            object.externalUrl,
            specifiedType: const FullType.nullable(String),
          );
    yield r'external_resource_state';
    yield serializers.serialize(
      object.externalResourceState,
      specifiedType: const FullType(
        LmsMaterialContentDtoExternalResourceStateEnum,
      ),
    );
    yield r'alternative_url';
    yield object.alternativeUrl == null
        ? null
        : serializers.serialize(
            object.alternativeUrl,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsMaterialContentDto object, {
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
    required LmsMaterialContentDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'title':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.title = valueDes;
          break;
        case r'description':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.description = valueDes;
          break;
        case r'category':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.category = valueDes;
          break;
        case r'material_type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.materialType = valueDes;
          break;
        case r'publication_state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.publicationState = valueDes;
          break;
        case r'projection':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      LmsMaterialContentDtoProjectionEnum,
                    ),
                  )
                  as LmsMaterialContentDtoProjectionEnum;
          result.projection = valueDes;
          break;
        case r'external_url':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.externalUrl = valueDes;
          break;
        case r'external_resource_state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      LmsMaterialContentDtoExternalResourceStateEnum,
                    ),
                  )
                  as LmsMaterialContentDtoExternalResourceStateEnum;
          result.externalResourceState = valueDes;
          break;
        case r'alternative_url':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.alternativeUrl = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsMaterialContentDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsMaterialContentDtoBuilder();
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

class LmsMaterialContentDtoProjectionEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'summary')
  static const LmsMaterialContentDtoProjectionEnum summary =
      _$lmsMaterialContentDtoProjectionEnum_summary;
  @BuiltValueEnumConst(wireName: r'content')
  static const LmsMaterialContentDtoProjectionEnum content =
      _$lmsMaterialContentDtoProjectionEnum_content;

  static Serializer<LmsMaterialContentDtoProjectionEnum> get serializer =>
      _$lmsMaterialContentDtoProjectionEnumSerializer;

  const LmsMaterialContentDtoProjectionEnum._(String name) : super(name);

  static BuiltSet<LmsMaterialContentDtoProjectionEnum> get values =>
      _$lmsMaterialContentDtoProjectionEnumValues;
  static LmsMaterialContentDtoProjectionEnum valueOf(String name) =>
      _$lmsMaterialContentDtoProjectionEnumValueOf(name);
}

class LmsMaterialContentDtoExternalResourceStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'available')
  static const LmsMaterialContentDtoExternalResourceStateEnum available =
      _$lmsMaterialContentDtoExternalResourceStateEnum_available;
  @BuiltValueEnumConst(wireName: r'unavailable')
  static const LmsMaterialContentDtoExternalResourceStateEnum unavailable =
      _$lmsMaterialContentDtoExternalResourceStateEnum_unavailable;
  @BuiltValueEnumConst(wireName: r'none')
  static const LmsMaterialContentDtoExternalResourceStateEnum none =
      _$lmsMaterialContentDtoExternalResourceStateEnum_none;

  static Serializer<LmsMaterialContentDtoExternalResourceStateEnum>
  get serializer => _$lmsMaterialContentDtoExternalResourceStateEnumSerializer;

  const LmsMaterialContentDtoExternalResourceStateEnum._(String name)
    : super(name);

  static BuiltSet<LmsMaterialContentDtoExternalResourceStateEnum> get values =>
      _$lmsMaterialContentDtoExternalResourceStateEnumValues;
  static LmsMaterialContentDtoExternalResourceStateEnum valueOf(String name) =>
      _$lmsMaterialContentDtoExternalResourceStateEnumValueOf(name);
}
