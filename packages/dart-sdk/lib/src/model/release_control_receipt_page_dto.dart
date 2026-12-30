//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/release_control_receipt_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'release_control_receipt_page_dto.g.dart';

/// ReleaseControlReceiptPageDto
///
/// Properties:
/// * [pagination] - Paging mode (API_DESIGN_SPEC §1): each page reflects current authorized state; no snapshot completeness claim
/// * [items]
/// * [nextCursor]
@BuiltValue()
abstract class ReleaseControlReceiptPageDto
    implements
        Built<ReleaseControlReceiptPageDto,
            ReleaseControlReceiptPageDtoBuilder> {
  /// Paging mode (API_DESIGN_SPEC §1): each page reflects current authorized state; no snapshot completeness claim
  @BuiltValueField(wireName: r'pagination')
  ReleaseControlReceiptPageDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'items')
  BuiltList<ReleaseControlReceiptDto> get items;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  ReleaseControlReceiptPageDto._();

  factory ReleaseControlReceiptPageDto(
          [void updates(ReleaseControlReceiptPageDtoBuilder b)]) =
      _$ReleaseControlReceiptPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ReleaseControlReceiptPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ReleaseControlReceiptPageDto> get serializer =>
      _$ReleaseControlReceiptPageDtoSerializer();
}

class _$ReleaseControlReceiptPageDtoSerializer
    implements PrimitiveSerializer<ReleaseControlReceiptPageDto> {
  @override
  final Iterable<Type> types = const [
    ReleaseControlReceiptPageDto,
    _$ReleaseControlReceiptPageDto
  ];

  @override
  final String wireName = r'ReleaseControlReceiptPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ReleaseControlReceiptPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType: const FullType(ReleaseControlReceiptPageDtoPaginationEnum),
    );
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType:
          const FullType(BuiltList, [FullType(ReleaseControlReceiptDto)]),
    );
    if (object.nextCursor != null) {
      yield r'next_cursor';
      yield serializers.serialize(
        object.nextCursor,
        specifiedType: const FullType.nullable(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    ReleaseControlReceiptPageDto object, {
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
    required ReleaseControlReceiptPageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'pagination':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(ReleaseControlReceiptPageDtoPaginationEnum),
          ) as ReleaseControlReceiptPageDtoPaginationEnum;
          result.pagination = valueDes;
          break;
        case r'items':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(BuiltList, [FullType(ReleaseControlReceiptDto)]),
          ) as BuiltList<ReleaseControlReceiptDto>;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ReleaseControlReceiptPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ReleaseControlReceiptPageDtoBuilder();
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

class ReleaseControlReceiptPageDtoPaginationEnum extends EnumClass {
  /// Paging mode (API_DESIGN_SPEC §1): each page reflects current authorized state; no snapshot completeness claim
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const ReleaseControlReceiptPageDtoPaginationEnum LIVE_KEYSET =
      _$releaseControlReceiptPageDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<ReleaseControlReceiptPageDtoPaginationEnum>
      get serializer => _$releaseControlReceiptPageDtoPaginationEnumSerializer;

  const ReleaseControlReceiptPageDtoPaginationEnum._(String name) : super(name);

  static BuiltSet<ReleaseControlReceiptPageDtoPaginationEnum> get values =>
      _$releaseControlReceiptPageDtoPaginationEnumValues;
  static ReleaseControlReceiptPageDtoPaginationEnum valueOf(String name) =>
      _$releaseControlReceiptPageDtoPaginationEnumValueOf(name);
}
