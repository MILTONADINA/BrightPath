//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'deny_leave_request_dto.g.dart';

/// DenyLeaveRequestDto
///
/// Properties:
/// * [reason] - Optional reason for denying the request
@BuiltValue()
abstract class DenyLeaveRequestDto
    implements Built<DenyLeaveRequestDto, DenyLeaveRequestDtoBuilder> {
  /// Optional reason for denying the request
  @BuiltValueField(wireName: r'reason')
  String? get reason;

  DenyLeaveRequestDto._();

  factory DenyLeaveRequestDto([void updates(DenyLeaveRequestDtoBuilder b)]) =
      _$DenyLeaveRequestDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(DenyLeaveRequestDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<DenyLeaveRequestDto> get serializer =>
      _$DenyLeaveRequestDtoSerializer();
}

class _$DenyLeaveRequestDtoSerializer
    implements PrimitiveSerializer<DenyLeaveRequestDto> {
  @override
  final Iterable<Type> types = const [
    DenyLeaveRequestDto,
    _$DenyLeaveRequestDto,
  ];

  @override
  final String wireName = r'DenyLeaveRequestDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    DenyLeaveRequestDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.reason != null) {
      yield r'reason';
      yield serializers.serialize(
        object.reason,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    DenyLeaveRequestDto object, {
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
    required DenyLeaveRequestDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reason = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  DenyLeaveRequestDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = DenyLeaveRequestDtoBuilder();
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
