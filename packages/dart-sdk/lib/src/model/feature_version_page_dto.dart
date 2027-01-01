//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/feature_version_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'feature_version_page_dto.g.dart';

/// FeatureVersionPageDto
///
/// Properties:
/// * [operatorId]
/// * [items]
/// * [nextCursor]
/// * [pagination]
@BuiltValue()
abstract class FeatureVersionPageDto
    implements Built<FeatureVersionPageDto, FeatureVersionPageDtoBuilder> {
  @BuiltValueField(wireName: r'operator_id')
  String get operatorId;

  @BuiltValueField(wireName: r'items')
  BuiltList<FeatureVersionDto> get items;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  @BuiltValueField(wireName: r'pagination')
  FeatureVersionPageDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  FeatureVersionPageDto._();

  factory FeatureVersionPageDto(
      [void updates(FeatureVersionPageDtoBuilder b)]) = _$FeatureVersionPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(FeatureVersionPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FeatureVersionPageDto> get serializer =>
      _$FeatureVersionPageDtoSerializer();
}

class _$FeatureVersionPageDtoSerializer
    implements PrimitiveSerializer<FeatureVersionPageDto> {
  @override
  final Iterable<Type> types = const [
    FeatureVersionPageDto,
    _$FeatureVersionPageDto
  ];

  @override
  final String wireName = r'FeatureVersionPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FeatureVersionPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'operator_id';
    yield serializers.serialize(
      object.operatorId,
      specifiedType: const FullType(String),
    );
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType: const FullType(BuiltList, [FullType(FeatureVersionDto)]),
    );
    yield r'next_cursor';
    yield object.nextCursor == null
        ? null
        : serializers.serialize(
            object.nextCursor,
            specifiedType: const FullType.nullable(String),
          );
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType: const FullType(FeatureVersionPageDtoPaginationEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    FeatureVersionPageDto object, {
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
    required FeatureVersionPageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'operator_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.operatorId = valueDes;
          break;
        case r'items':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(BuiltList, [FullType(FeatureVersionDto)]),
          ) as BuiltList<FeatureVersionDto>;
          result.items.replace(valueDes);
          break;
        case r'next_cursor':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.nextCursor = valueDes;
          break;
        case r'pagination':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(FeatureVersionPageDtoPaginationEnum),
          ) as FeatureVersionPageDtoPaginationEnum;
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
  FeatureVersionPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FeatureVersionPageDtoBuilder();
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

class FeatureVersionPageDtoPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const FeatureVersionPageDtoPaginationEnum LIVE_KEYSET =
      _$featureVersionPageDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<FeatureVersionPageDtoPaginationEnum> get serializer =>
      _$featureVersionPageDtoPaginationEnumSerializer;

  const FeatureVersionPageDtoPaginationEnum._(String name) : super(name);

  static BuiltSet<FeatureVersionPageDtoPaginationEnum> get values =>
      _$featureVersionPageDtoPaginationEnumValues;
  static FeatureVersionPageDtoPaginationEnum valueOf(String name) =>
      _$featureVersionPageDtoPaginationEnumValueOf(name);
}
