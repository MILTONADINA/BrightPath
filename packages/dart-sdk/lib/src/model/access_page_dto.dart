//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/access_item_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'access_page_dto.g.dart';

/// AccessPageDto
///
/// Properties:
/// * [pagination]
/// * [data]
/// * [nextCursor]
@BuiltValue()
abstract class AccessPageDto
    implements Built<AccessPageDto, AccessPageDtoBuilder> {
  @BuiltValueField(wireName: r'pagination')
  AccessPageDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'data')
  BuiltList<AccessItemDto> get data;

  @BuiltValueField(wireName: r'nextCursor')
  String? get nextCursor;

  AccessPageDto._();

  factory AccessPageDto([void updates(AccessPageDtoBuilder b)]) =
      _$AccessPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AccessPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AccessPageDto> get serializer =>
      _$AccessPageDtoSerializer();
}

class _$AccessPageDtoSerializer implements PrimitiveSerializer<AccessPageDto> {
  @override
  final Iterable<Type> types = const [AccessPageDto, _$AccessPageDto];

  @override
  final String wireName = r'AccessPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AccessPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType: const FullType(AccessPageDtoPaginationEnum),
    );
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [FullType(AccessItemDto)]),
    );
    yield r'nextCursor';
    yield object.nextCursor == null
        ? null
        : serializers.serialize(
            object.nextCursor,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    AccessPageDto object, {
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
    required AccessPageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'pagination':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(AccessPageDtoPaginationEnum),
          ) as AccessPageDtoPaginationEnum;
          result.pagination = valueDes;
          break;
        case r'data':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltList, [FullType(AccessItemDto)]),
          ) as BuiltList<AccessItemDto>;
          result.data.replace(valueDes);
          break;
        case r'nextCursor':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.nextCursor = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AccessPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AccessPageDtoBuilder();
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

class AccessPageDtoPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const AccessPageDtoPaginationEnum LIVE_KEYSET =
      _$accessPageDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<AccessPageDtoPaginationEnum> get serializer =>
      _$accessPageDtoPaginationEnumSerializer;

  const AccessPageDtoPaginationEnum._(String name) : super(name);

  static BuiltSet<AccessPageDtoPaginationEnum> get values =>
      _$accessPageDtoPaginationEnumValues;
  static AccessPageDtoPaginationEnum valueOf(String name) =>
      _$accessPageDtoPaginationEnumValueOf(name);
}
