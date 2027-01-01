//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'grade_level_page_dto.g.dart';

/// GradeLevelPageDto
///
/// Properties:
/// * [data]
/// * [meta]
/// * [pagination]
@BuiltValue()
abstract class GradeLevelPageDto
    implements Built<GradeLevelPageDto, GradeLevelPageDtoBuilder> {
  @BuiltValueField(wireName: r'data')
  BuiltList<JsonObject> get data;

  @BuiltValueField(wireName: r'meta')
  BuiltMap<String, JsonObject?> get meta;

  @BuiltValueField(wireName: r'pagination')
  GradeLevelPageDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  GradeLevelPageDto._();

  factory GradeLevelPageDto([void updates(GradeLevelPageDtoBuilder b)]) =
      _$GradeLevelPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(GradeLevelPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<GradeLevelPageDto> get serializer =>
      _$GradeLevelPageDtoSerializer();
}

class _$GradeLevelPageDtoSerializer
    implements PrimitiveSerializer<GradeLevelPageDto> {
  @override
  final Iterable<Type> types = const [GradeLevelPageDto, _$GradeLevelPageDto];

  @override
  final String wireName = r'GradeLevelPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    GradeLevelPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [FullType(JsonObject)]),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(
          BuiltMap, [FullType(String), FullType.nullable(JsonObject)]),
    );
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType: const FullType(GradeLevelPageDtoPaginationEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    GradeLevelPageDto object, {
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
    required GradeLevelPageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'data':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltList, [FullType(JsonObject)]),
          ) as BuiltList<JsonObject>;
          result.data.replace(valueDes);
          break;
        case r'meta':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                BuiltMap, [FullType(String), FullType.nullable(JsonObject)]),
          ) as BuiltMap<String, JsonObject?>;
          result.meta.replace(valueDes);
          break;
        case r'pagination':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(GradeLevelPageDtoPaginationEnum),
          ) as GradeLevelPageDtoPaginationEnum;
          result.pagination = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  GradeLevelPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = GradeLevelPageDtoBuilder();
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

class GradeLevelPageDtoPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const GradeLevelPageDtoPaginationEnum LIVE_KEYSET =
      _$gradeLevelPageDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<GradeLevelPageDtoPaginationEnum> get serializer =>
      _$gradeLevelPageDtoPaginationEnumSerializer;

  const GradeLevelPageDtoPaginationEnum._(String name) : super(name);

  static BuiltSet<GradeLevelPageDtoPaginationEnum> get values =>
      _$gradeLevelPageDtoPaginationEnumValues;
  static GradeLevelPageDtoPaginationEnum valueOf(String name) =>
      _$gradeLevelPageDtoPaginationEnumValueOf(name);
}
