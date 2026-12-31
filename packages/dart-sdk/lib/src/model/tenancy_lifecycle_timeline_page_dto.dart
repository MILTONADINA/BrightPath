//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/tenancy_lifecycle_timeline_entry_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tenancy_lifecycle_timeline_page_dto.g.dart';

/// TenancyLifecycleTimelinePageDto
///
/// Properties:
/// * [items]
/// * [nextCursor]
/// * [pagination]
@BuiltValue()
abstract class TenancyLifecycleTimelinePageDto
    implements
        Built<TenancyLifecycleTimelinePageDto,
            TenancyLifecycleTimelinePageDtoBuilder> {
  @BuiltValueField(wireName: r'items')
  BuiltList<TenancyLifecycleTimelineEntryDto> get items;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  @BuiltValueField(wireName: r'pagination')
  TenancyLifecycleTimelinePageDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  TenancyLifecycleTimelinePageDto._();

  factory TenancyLifecycleTimelinePageDto(
          [void updates(TenancyLifecycleTimelinePageDtoBuilder b)]) =
      _$TenancyLifecycleTimelinePageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TenancyLifecycleTimelinePageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TenancyLifecycleTimelinePageDto> get serializer =>
      _$TenancyLifecycleTimelinePageDtoSerializer();
}

class _$TenancyLifecycleTimelinePageDtoSerializer
    implements PrimitiveSerializer<TenancyLifecycleTimelinePageDto> {
  @override
  final Iterable<Type> types = const [
    TenancyLifecycleTimelinePageDto,
    _$TenancyLifecycleTimelinePageDto
  ];

  @override
  final String wireName = r'TenancyLifecycleTimelinePageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TenancyLifecycleTimelinePageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType: const FullType(
          BuiltList, [FullType(TenancyLifecycleTimelineEntryDto)]),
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
          const FullType(TenancyLifecycleTimelinePageDtoPaginationEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TenancyLifecycleTimelinePageDto object, {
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
    required TenancyLifecycleTimelinePageDtoBuilder result,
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
                BuiltList, [FullType(TenancyLifecycleTimelineEntryDto)]),
          ) as BuiltList<TenancyLifecycleTimelineEntryDto>;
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
                const FullType(TenancyLifecycleTimelinePageDtoPaginationEnum),
          ) as TenancyLifecycleTimelinePageDtoPaginationEnum;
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
  TenancyLifecycleTimelinePageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TenancyLifecycleTimelinePageDtoBuilder();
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

class TenancyLifecycleTimelinePageDtoPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const TenancyLifecycleTimelinePageDtoPaginationEnum LIVE_KEYSET =
      _$tenancyLifecycleTimelinePageDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<TenancyLifecycleTimelinePageDtoPaginationEnum>
      get serializer =>
          _$tenancyLifecycleTimelinePageDtoPaginationEnumSerializer;

  const TenancyLifecycleTimelinePageDtoPaginationEnum._(String name)
      : super(name);

  static BuiltSet<TenancyLifecycleTimelinePageDtoPaginationEnum> get values =>
      _$tenancyLifecycleTimelinePageDtoPaginationEnumValues;
  static TenancyLifecycleTimelinePageDtoPaginationEnum valueOf(String name) =>
      _$tenancyLifecycleTimelinePageDtoPaginationEnumValueOf(name);
}
