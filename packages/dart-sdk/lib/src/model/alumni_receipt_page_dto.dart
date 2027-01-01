//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/alumni_receipt_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_receipt_page_dto.g.dart';

/// AlumniReceiptPageDto
///
/// Properties:
/// * [pagination]
/// * [data]
/// * [nextCursor]
@BuiltValue()
abstract class AlumniReceiptPageDto
    implements Built<AlumniReceiptPageDto, AlumniReceiptPageDtoBuilder> {
  @BuiltValueField(wireName: r'pagination')
  AlumniReceiptPageDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'data')
  BuiltList<AlumniReceiptDto> get data;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  AlumniReceiptPageDto._();

  factory AlumniReceiptPageDto([void updates(AlumniReceiptPageDtoBuilder b)]) =
      _$AlumniReceiptPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniReceiptPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniReceiptPageDto> get serializer =>
      _$AlumniReceiptPageDtoSerializer();
}

class _$AlumniReceiptPageDtoSerializer
    implements PrimitiveSerializer<AlumniReceiptPageDto> {
  @override
  final Iterable<Type> types = const [
    AlumniReceiptPageDto,
    _$AlumniReceiptPageDto
  ];

  @override
  final String wireName = r'AlumniReceiptPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniReceiptPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType: const FullType(AlumniReceiptPageDtoPaginationEnum),
    );
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [FullType(AlumniReceiptDto)]),
    );
    yield r'next_cursor';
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
    AlumniReceiptPageDto object, {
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
    required AlumniReceiptPageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'pagination':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(AlumniReceiptPageDtoPaginationEnum),
          ) as AlumniReceiptPageDtoPaginationEnum;
          result.pagination = valueDes;
          break;
        case r'data':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(BuiltList, [FullType(AlumniReceiptDto)]),
          ) as BuiltList<AlumniReceiptDto>;
          result.data.replace(valueDes);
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
  AlumniReceiptPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniReceiptPageDtoBuilder();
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

class AlumniReceiptPageDtoPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const AlumniReceiptPageDtoPaginationEnum LIVE_KEYSET =
      _$alumniReceiptPageDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<AlumniReceiptPageDtoPaginationEnum> get serializer =>
      _$alumniReceiptPageDtoPaginationEnumSerializer;

  const AlumniReceiptPageDtoPaginationEnum._(String name) : super(name);

  static BuiltSet<AlumniReceiptPageDtoPaginationEnum> get values =>
      _$alumniReceiptPageDtoPaginationEnumValues;
  static AlumniReceiptPageDtoPaginationEnum valueOf(String name) =>
      _$alumniReceiptPageDtoPaginationEnumValueOf(name);
}
