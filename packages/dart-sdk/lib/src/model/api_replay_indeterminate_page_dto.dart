//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/api_replay_indeterminate_item_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'api_replay_indeterminate_page_dto.g.dart';

/// ApiReplayIndeterminatePageDto
///
/// Properties:
/// * [items]
/// * [nextCursor]
/// * [pagination]
@BuiltValue()
abstract class ApiReplayIndeterminatePageDto
    implements
        Built<ApiReplayIndeterminatePageDto,
            ApiReplayIndeterminatePageDtoBuilder> {
  @BuiltValueField(wireName: r'items')
  BuiltList<ApiReplayIndeterminateItemDto> get items;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  @BuiltValueField(wireName: r'pagination')
  ApiReplayIndeterminatePageDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  ApiReplayIndeterminatePageDto._();

  factory ApiReplayIndeterminatePageDto(
          [void updates(ApiReplayIndeterminatePageDtoBuilder b)]) =
      _$ApiReplayIndeterminatePageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ApiReplayIndeterminatePageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ApiReplayIndeterminatePageDto> get serializer =>
      _$ApiReplayIndeterminatePageDtoSerializer();
}

class _$ApiReplayIndeterminatePageDtoSerializer
    implements PrimitiveSerializer<ApiReplayIndeterminatePageDto> {
  @override
  final Iterable<Type> types = const [
    ApiReplayIndeterminatePageDto,
    _$ApiReplayIndeterminatePageDto
  ];

  @override
  final String wireName = r'ApiReplayIndeterminatePageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ApiReplayIndeterminatePageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType:
          const FullType(BuiltList, [FullType(ApiReplayIndeterminateItemDto)]),
    );
    if (object.nextCursor != null) {
      yield r'next_cursor';
      yield serializers.serialize(
        object.nextCursor,
        specifiedType: const FullType.nullable(String),
      );
    }
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType:
          const FullType(ApiReplayIndeterminatePageDtoPaginationEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ApiReplayIndeterminatePageDto object, {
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
    required ApiReplayIndeterminatePageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'items':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                BuiltList, [FullType(ApiReplayIndeterminateItemDto)]),
          ) as BuiltList<ApiReplayIndeterminateItemDto>;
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
            specifiedType:
                const FullType(ApiReplayIndeterminatePageDtoPaginationEnum),
          ) as ApiReplayIndeterminatePageDtoPaginationEnum;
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
  ApiReplayIndeterminatePageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ApiReplayIndeterminatePageDtoBuilder();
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

class ApiReplayIndeterminatePageDtoPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const ApiReplayIndeterminatePageDtoPaginationEnum LIVE_KEYSET =
      _$apiReplayIndeterminatePageDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<ApiReplayIndeterminatePageDtoPaginationEnum>
      get serializer => _$apiReplayIndeterminatePageDtoPaginationEnumSerializer;

  const ApiReplayIndeterminatePageDtoPaginationEnum._(String name)
      : super(name);

  static BuiltSet<ApiReplayIndeterminatePageDtoPaginationEnum> get values =>
      _$apiReplayIndeterminatePageDtoPaginationEnumValues;
  static ApiReplayIndeterminatePageDtoPaginationEnum valueOf(String name) =>
      _$apiReplayIndeterminatePageDtoPaginationEnumValueOf(name);
}
