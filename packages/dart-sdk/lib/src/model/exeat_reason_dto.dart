//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'exeat_reason_dto.g.dart';

/// ExeatReasonDto
///
/// Properties:
/// * [reason] - Reason for the review or appeal
@BuiltValue()
abstract class ExeatReasonDto
    implements Built<ExeatReasonDto, ExeatReasonDtoBuilder> {
  /// Reason for the review or appeal
  @BuiltValueField(wireName: r'reason')
  String get reason;

  ExeatReasonDto._();

  factory ExeatReasonDto([void updates(ExeatReasonDtoBuilder b)]) =
      _$ExeatReasonDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ExeatReasonDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ExeatReasonDto> get serializer =>
      _$ExeatReasonDtoSerializer();
}

class _$ExeatReasonDtoSerializer
    implements PrimitiveSerializer<ExeatReasonDto> {
  @override
  final Iterable<Type> types = const [ExeatReasonDto, _$ExeatReasonDto];

  @override
  final String wireName = r'ExeatReasonDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ExeatReasonDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ExeatReasonDto object, {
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
    required ExeatReasonDtoBuilder result,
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
  ExeatReasonDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ExeatReasonDtoBuilder();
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
