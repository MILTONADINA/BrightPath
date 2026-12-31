//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/student_outstanding_invoice_response_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/student_outstanding_invoice_page_meta_response_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'student_outstanding_invoice_page_response_dto.g.dart';

/// StudentOutstandingInvoicePageResponseDto
///
/// Properties:
/// * [pagination]
/// * [data]
/// * [meta]
@BuiltValue()
abstract class StudentOutstandingInvoicePageResponseDto
    implements
        Built<StudentOutstandingInvoicePageResponseDto,
            StudentOutstandingInvoicePageResponseDtoBuilder> {
  @BuiltValueField(wireName: r'pagination')
  StudentOutstandingInvoicePageResponseDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'data')
  BuiltList<StudentOutstandingInvoiceResponseDto> get data;

  @BuiltValueField(wireName: r'meta')
  StudentOutstandingInvoicePageMetaResponseDto get meta;

  StudentOutstandingInvoicePageResponseDto._();

  factory StudentOutstandingInvoicePageResponseDto(
          [void updates(StudentOutstandingInvoicePageResponseDtoBuilder b)]) =
      _$StudentOutstandingInvoicePageResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(StudentOutstandingInvoicePageResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<StudentOutstandingInvoicePageResponseDto> get serializer =>
      _$StudentOutstandingInvoicePageResponseDtoSerializer();
}

class _$StudentOutstandingInvoicePageResponseDtoSerializer
    implements PrimitiveSerializer<StudentOutstandingInvoicePageResponseDto> {
  @override
  final Iterable<Type> types = const [
    StudentOutstandingInvoicePageResponseDto,
    _$StudentOutstandingInvoicePageResponseDto
  ];

  @override
  final String wireName = r'StudentOutstandingInvoicePageResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    StudentOutstandingInvoicePageResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType: const FullType(
          StudentOutstandingInvoicePageResponseDtoPaginationEnum),
    );
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(
          BuiltList, [FullType(StudentOutstandingInvoiceResponseDto)]),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType:
          const FullType(StudentOutstandingInvoicePageMetaResponseDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    StudentOutstandingInvoicePageResponseDto object, {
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
    required StudentOutstandingInvoicePageResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'pagination':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                StudentOutstandingInvoicePageResponseDtoPaginationEnum),
          ) as StudentOutstandingInvoicePageResponseDtoPaginationEnum;
          result.pagination = valueDes;
          break;
        case r'data':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                BuiltList, [FullType(StudentOutstandingInvoiceResponseDto)]),
          ) as BuiltList<StudentOutstandingInvoiceResponseDto>;
          result.data.replace(valueDes);
          break;
        case r'meta':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(StudentOutstandingInvoicePageMetaResponseDto),
          ) as StudentOutstandingInvoicePageMetaResponseDto;
          result.meta.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  StudentOutstandingInvoicePageResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = StudentOutstandingInvoicePageResponseDtoBuilder();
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

class StudentOutstandingInvoicePageResponseDtoPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const StudentOutstandingInvoicePageResponseDtoPaginationEnum
      LIVE_KEYSET =
      _$studentOutstandingInvoicePageResponseDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<StudentOutstandingInvoicePageResponseDtoPaginationEnum>
      get serializer =>
          _$studentOutstandingInvoicePageResponseDtoPaginationEnumSerializer;

  const StudentOutstandingInvoicePageResponseDtoPaginationEnum._(String name)
      : super(name);

  static BuiltSet<StudentOutstandingInvoicePageResponseDtoPaginationEnum>
      get values =>
          _$studentOutstandingInvoicePageResponseDtoPaginationEnumValues;
  static StudentOutstandingInvoicePageResponseDtoPaginationEnum valueOf(
          String name) =>
      _$studentOutstandingInvoicePageResponseDtoPaginationEnumValueOf(name);
}
