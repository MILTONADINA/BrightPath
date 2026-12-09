//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/date.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_invoice_dto.g.dart';

/// CreateInvoiceDto
///
/// Properties:
/// * [studentId]
/// * [amount]
/// * [dueDate]
/// * [description]
/// * [feeStructureId]
/// * [clientRequestId]
@BuiltValue()
abstract class CreateInvoiceDto
    implements Built<CreateInvoiceDto, CreateInvoiceDtoBuilder> {
  @BuiltValueField(wireName: r'student_id')
  String get studentId;

  @BuiltValueField(wireName: r'amount')
  String get amount;

  @BuiltValueField(wireName: r'due_date')
  Date? get dueDate;

  @BuiltValueField(wireName: r'description')
  String? get description;

  @BuiltValueField(wireName: r'fee_structure_id')
  String? get feeStructureId;

  @BuiltValueField(wireName: r'client_request_id')
  String? get clientRequestId;

  CreateInvoiceDto._();

  factory CreateInvoiceDto([void updates(CreateInvoiceDtoBuilder b)]) =
      _$CreateInvoiceDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateInvoiceDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateInvoiceDto> get serializer =>
      _$CreateInvoiceDtoSerializer();
}

class _$CreateInvoiceDtoSerializer
    implements PrimitiveSerializer<CreateInvoiceDto> {
  @override
  final Iterable<Type> types = const [CreateInvoiceDto, _$CreateInvoiceDto];

  @override
  final String wireName = r'CreateInvoiceDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateInvoiceDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'student_id';
    yield serializers.serialize(
      object.studentId,
      specifiedType: const FullType(String),
    );
    yield r'amount';
    yield serializers.serialize(
      object.amount,
      specifiedType: const FullType(String),
    );
    if (object.dueDate != null) {
      yield r'due_date';
      yield serializers.serialize(
        object.dueDate,
        specifiedType: const FullType(Date),
      );
    }
    if (object.description != null) {
      yield r'description';
      yield serializers.serialize(
        object.description,
        specifiedType: const FullType(String),
      );
    }
    if (object.feeStructureId != null) {
      yield r'fee_structure_id';
      yield serializers.serialize(
        object.feeStructureId,
        specifiedType: const FullType(String),
      );
    }
    if (object.clientRequestId != null) {
      yield r'client_request_id';
      yield serializers.serialize(
        object.clientRequestId,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateInvoiceDto object, {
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
    required CreateInvoiceDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'student_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.studentId = valueDes;
          break;
        case r'amount':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.amount = valueDes;
          break;
        case r'due_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(Date),
                  )
                  as Date;
          result.dueDate = valueDes;
          break;
        case r'description':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.description = valueDes;
          break;
        case r'fee_structure_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.feeStructureId = valueDes;
          break;
        case r'client_request_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.clientRequestId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateInvoiceDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateInvoiceDtoBuilder();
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
