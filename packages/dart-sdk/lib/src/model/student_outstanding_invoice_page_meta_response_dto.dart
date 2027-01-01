//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'student_outstanding_invoice_page_meta_response_dto.g.dart';

/// StudentOutstandingInvoicePageMetaResponseDto
///
/// Properties:
/// * [total]
/// * [limit]
/// * [hasMore]
/// * [nextCursor]
@BuiltValue()
abstract class StudentOutstandingInvoicePageMetaResponseDto
    implements
        Built<StudentOutstandingInvoicePageMetaResponseDto,
            StudentOutstandingInvoicePageMetaResponseDtoBuilder> {
  @BuiltValueField(wireName: r'total')
  num get total;

  @BuiltValueField(wireName: r'limit')
  num get limit;

  @BuiltValueField(wireName: r'hasMore')
  bool get hasMore;

  @BuiltValueField(wireName: r'nextCursor')
  String? get nextCursor;

  StudentOutstandingInvoicePageMetaResponseDto._();

  factory StudentOutstandingInvoicePageMetaResponseDto(
          [void updates(
              StudentOutstandingInvoicePageMetaResponseDtoBuilder b)]) =
      _$StudentOutstandingInvoicePageMetaResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
          StudentOutstandingInvoicePageMetaResponseDtoBuilder b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<StudentOutstandingInvoicePageMetaResponseDto>
      get serializer =>
          _$StudentOutstandingInvoicePageMetaResponseDtoSerializer();
}

class _$StudentOutstandingInvoicePageMetaResponseDtoSerializer
    implements
        PrimitiveSerializer<StudentOutstandingInvoicePageMetaResponseDto> {
  @override
  final Iterable<Type> types = const [
    StudentOutstandingInvoicePageMetaResponseDto,
    _$StudentOutstandingInvoicePageMetaResponseDto
  ];

  @override
  final String wireName = r'StudentOutstandingInvoicePageMetaResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    StudentOutstandingInvoicePageMetaResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'total';
    yield serializers.serialize(
      object.total,
      specifiedType: const FullType(num),
    );
    yield r'limit';
    yield serializers.serialize(
      object.limit,
      specifiedType: const FullType(num),
    );
    yield r'hasMore';
    yield serializers.serialize(
      object.hasMore,
      specifiedType: const FullType(bool),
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
    StudentOutstandingInvoicePageMetaResponseDto object, {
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
    required StudentOutstandingInvoicePageMetaResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'total':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.total = valueDes;
          break;
        case r'limit':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.limit = valueDes;
          break;
        case r'hasMore':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.hasMore = valueDes;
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
  StudentOutstandingInvoicePageMetaResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = StudentOutstandingInvoicePageMetaResponseDtoBuilder();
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
