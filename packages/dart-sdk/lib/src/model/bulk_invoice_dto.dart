//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'bulk_invoice_dto.g.dart';

/// BulkInvoiceDto
///
/// Properties:
/// * [studentIds]
/// * [academicYearId]
/// * [termId]
/// * [feeStructureIds]
/// * [dueDate]
@BuiltValue()
abstract class BulkInvoiceDto
    implements Built<BulkInvoiceDto, BulkInvoiceDtoBuilder> {
  @BuiltValueField(wireName: r'studentIds')
  BuiltList<String> get studentIds;

  @BuiltValueField(wireName: r'academicYearId')
  String get academicYearId;

  @BuiltValueField(wireName: r'termId')
  String? get termId;

  @BuiltValueField(wireName: r'feeStructureIds')
  BuiltList<String> get feeStructureIds;

  @BuiltValueField(wireName: r'dueDate')
  String get dueDate;

  BulkInvoiceDto._();

  factory BulkInvoiceDto([void updates(BulkInvoiceDtoBuilder b)]) =
      _$BulkInvoiceDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(BulkInvoiceDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<BulkInvoiceDto> get serializer =>
      _$BulkInvoiceDtoSerializer();
}

class _$BulkInvoiceDtoSerializer
    implements PrimitiveSerializer<BulkInvoiceDto> {
  @override
  final Iterable<Type> types = const [BulkInvoiceDto, _$BulkInvoiceDto];

  @override
  final String wireName = r'BulkInvoiceDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    BulkInvoiceDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'studentIds';
    yield serializers.serialize(
      object.studentIds,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'academicYearId';
    yield serializers.serialize(
      object.academicYearId,
      specifiedType: const FullType(String),
    );
    if (object.termId != null) {
      yield r'termId';
      yield serializers.serialize(
        object.termId,
        specifiedType: const FullType(String),
      );
    }
    yield r'feeStructureIds';
    yield serializers.serialize(
      object.feeStructureIds,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'dueDate';
    yield serializers.serialize(
      object.dueDate,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    BulkInvoiceDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(
      serializers,
      object,
      specifiedType: specifiedType,
    ).toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required BulkInvoiceDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'studentIds':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.studentIds.replace(valueDes);
          break;
        case r'academicYearId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.academicYearId = valueDes;
          break;
        case r'termId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.termId = valueDes;
          break;
        case r'feeStructureIds':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.feeStructureIds.replace(valueDes);
          break;
        case r'dueDate':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.dueDate = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  BulkInvoiceDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = BulkInvoiceDtoBuilder();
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
