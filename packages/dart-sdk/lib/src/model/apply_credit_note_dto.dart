//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'apply_credit_note_dto.g.dart';

/// ApplyCreditNoteDto
///
/// Properties:
/// * [invoiceId] - Invoice receiving the credit
/// * [amount]
/// * [clientRequestId] - Stable UUID identifying this redemption attempt
@BuiltValue()
abstract class ApplyCreditNoteDto
    implements Built<ApplyCreditNoteDto, ApplyCreditNoteDtoBuilder> {
  /// Invoice receiving the credit
  @BuiltValueField(wireName: r'invoiceId')
  String get invoiceId;

  @BuiltValueField(wireName: r'amount')
  String get amount;

  /// Stable UUID identifying this redemption attempt
  @BuiltValueField(wireName: r'clientRequestId')
  String get clientRequestId;

  ApplyCreditNoteDto._();

  factory ApplyCreditNoteDto([void updates(ApplyCreditNoteDtoBuilder b)]) =
      _$ApplyCreditNoteDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ApplyCreditNoteDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ApplyCreditNoteDto> get serializer =>
      _$ApplyCreditNoteDtoSerializer();
}

class _$ApplyCreditNoteDtoSerializer
    implements PrimitiveSerializer<ApplyCreditNoteDto> {
  @override
  final Iterable<Type> types = const [ApplyCreditNoteDto, _$ApplyCreditNoteDto];

  @override
  final String wireName = r'ApplyCreditNoteDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ApplyCreditNoteDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'invoiceId';
    yield serializers.serialize(
      object.invoiceId,
      specifiedType: const FullType(String),
    );
    yield r'amount';
    yield serializers.serialize(
      object.amount,
      specifiedType: const FullType(String),
    );
    yield r'clientRequestId';
    yield serializers.serialize(
      object.clientRequestId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ApplyCreditNoteDto object, {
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
    required ApplyCreditNoteDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'invoiceId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.invoiceId = valueDes;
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
        case r'clientRequestId':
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
  ApplyCreditNoteDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ApplyCreditNoteDtoBuilder();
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
