//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/alumni_receipt_measure_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_receipt_measure_page_dto.g.dart';

/// AlumniReceiptMeasurePageDto
///
/// Properties:
/// * [pagination]
/// * [data]
/// * [nextCursor]
@BuiltValue()
abstract class AlumniReceiptMeasurePageDto
    implements
        Built<AlumniReceiptMeasurePageDto, AlumniReceiptMeasurePageDtoBuilder> {
  @BuiltValueField(wireName: r'pagination')
  AlumniReceiptMeasurePageDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'data')
  BuiltList<AlumniReceiptMeasureDto> get data;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  AlumniReceiptMeasurePageDto._();

  factory AlumniReceiptMeasurePageDto(
          [void updates(AlumniReceiptMeasurePageDtoBuilder b)]) =
      _$AlumniReceiptMeasurePageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniReceiptMeasurePageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniReceiptMeasurePageDto> get serializer =>
      _$AlumniReceiptMeasurePageDtoSerializer();
}

class _$AlumniReceiptMeasurePageDtoSerializer
    implements PrimitiveSerializer<AlumniReceiptMeasurePageDto> {
  @override
  final Iterable<Type> types = const [
    AlumniReceiptMeasurePageDto,
    _$AlumniReceiptMeasurePageDto
  ];

  @override
  final String wireName = r'AlumniReceiptMeasurePageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniReceiptMeasurePageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType: const FullType(AlumniReceiptMeasurePageDtoPaginationEnum),
    );
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType:
          const FullType(BuiltList, [FullType(AlumniReceiptMeasureDto)]),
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
    AlumniReceiptMeasurePageDto object, {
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
    required AlumniReceiptMeasurePageDtoBuilder result,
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
                const FullType(AlumniReceiptMeasurePageDtoPaginationEnum),
          ) as AlumniReceiptMeasurePageDtoPaginationEnum;
          result.pagination = valueDes;
          break;
        case r'data':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(BuiltList, [FullType(AlumniReceiptMeasureDto)]),
          ) as BuiltList<AlumniReceiptMeasureDto>;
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
  AlumniReceiptMeasurePageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniReceiptMeasurePageDtoBuilder();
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

class AlumniReceiptMeasurePageDtoPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const AlumniReceiptMeasurePageDtoPaginationEnum LIVE_KEYSET =
      _$alumniReceiptMeasurePageDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<AlumniReceiptMeasurePageDtoPaginationEnum> get serializer =>
      _$alumniReceiptMeasurePageDtoPaginationEnumSerializer;

  const AlumniReceiptMeasurePageDtoPaginationEnum._(String name) : super(name);

  static BuiltSet<AlumniReceiptMeasurePageDtoPaginationEnum> get values =>
      _$alumniReceiptMeasurePageDtoPaginationEnumValues;
  static AlumniReceiptMeasurePageDtoPaginationEnum valueOf(String name) =>
      _$alumniReceiptMeasurePageDtoPaginationEnumValueOf(name);
}
