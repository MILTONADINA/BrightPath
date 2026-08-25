//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'approve_refund_dto.g.dart';

/// ApproveRefundDto
///
/// Properties:
/// * [notes] - Optional notes for approval or rejection
@BuiltValue()
abstract class ApproveRefundDto
    implements Built<ApproveRefundDto, ApproveRefundDtoBuilder> {
  /// Optional notes for approval or rejection
  @BuiltValueField(wireName: r'notes')
  String? get notes;

  ApproveRefundDto._();

  factory ApproveRefundDto([void updates(ApproveRefundDtoBuilder b)]) =
      _$ApproveRefundDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ApproveRefundDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ApproveRefundDto> get serializer =>
      _$ApproveRefundDtoSerializer();
}

class _$ApproveRefundDtoSerializer
    implements PrimitiveSerializer<ApproveRefundDto> {
  @override
  final Iterable<Type> types = const [ApproveRefundDto, _$ApproveRefundDto];

  @override
  final String wireName = r'ApproveRefundDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ApproveRefundDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.notes != null) {
      yield r'notes';
      yield serializers.serialize(
        object.notes,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    ApproveRefundDto object, {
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
    required ApproveRefundDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'notes':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.notes = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ApproveRefundDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ApproveRefundDtoBuilder();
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
