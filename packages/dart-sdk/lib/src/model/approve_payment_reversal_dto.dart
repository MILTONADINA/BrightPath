//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'approve_payment_reversal_dto.g.dart';

/// ApprovePaymentReversalDto
///
/// Properties:
/// * [note] - Optional note recorded with the approval
@BuiltValue()
abstract class ApprovePaymentReversalDto
    implements
        Built<ApprovePaymentReversalDto, ApprovePaymentReversalDtoBuilder> {
  /// Optional note recorded with the approval
  @BuiltValueField(wireName: r'note')
  String? get note;

  ApprovePaymentReversalDto._();

  factory ApprovePaymentReversalDto([
    void updates(ApprovePaymentReversalDtoBuilder b),
  ]) = _$ApprovePaymentReversalDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ApprovePaymentReversalDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ApprovePaymentReversalDto> get serializer =>
      _$ApprovePaymentReversalDtoSerializer();
}

class _$ApprovePaymentReversalDtoSerializer
    implements PrimitiveSerializer<ApprovePaymentReversalDto> {
  @override
  final Iterable<Type> types = const [
    ApprovePaymentReversalDto,
    _$ApprovePaymentReversalDto,
  ];

  @override
  final String wireName = r'ApprovePaymentReversalDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ApprovePaymentReversalDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.note != null) {
      yield r'note';
      yield serializers.serialize(
        object.note,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    ApprovePaymentReversalDto object, {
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
    required ApprovePaymentReversalDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'note':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.note = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ApprovePaymentReversalDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ApprovePaymentReversalDtoBuilder();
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
