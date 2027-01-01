//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'end_supervision_dto.g.dart';

/// EndSupervisionDto
///
/// Properties:
/// * [reason]
@BuiltValue()
abstract class EndSupervisionDto
    implements Built<EndSupervisionDto, EndSupervisionDtoBuilder> {
  @BuiltValueField(wireName: r'reason')
  String get reason;

  EndSupervisionDto._();

  factory EndSupervisionDto([void updates(EndSupervisionDtoBuilder b)]) =
      _$EndSupervisionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(EndSupervisionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<EndSupervisionDto> get serializer =>
      _$EndSupervisionDtoSerializer();
}

class _$EndSupervisionDtoSerializer
    implements PrimitiveSerializer<EndSupervisionDto> {
  @override
  final Iterable<Type> types = const [EndSupervisionDto, _$EndSupervisionDto];

  @override
  final String wireName = r'EndSupervisionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    EndSupervisionDto object, {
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
    EndSupervisionDto object, {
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
    required EndSupervisionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'reason':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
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
  EndSupervisionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = EndSupervisionDtoBuilder();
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
