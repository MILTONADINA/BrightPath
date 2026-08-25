//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'self_data_erasure_dto.g.dart';

/// SelfDataErasureDto
///
/// Properties:
/// * [reason] - Reason for data erasure request
@BuiltValue()
abstract class SelfDataErasureDto
    implements Built<SelfDataErasureDto, SelfDataErasureDtoBuilder> {
  /// Reason for data erasure request
  @BuiltValueField(wireName: r'reason')
  String? get reason;

  SelfDataErasureDto._();

  factory SelfDataErasureDto([void updates(SelfDataErasureDtoBuilder b)]) =
      _$SelfDataErasureDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SelfDataErasureDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SelfDataErasureDto> get serializer =>
      _$SelfDataErasureDtoSerializer();
}

class _$SelfDataErasureDtoSerializer
    implements PrimitiveSerializer<SelfDataErasureDto> {
  @override
  final Iterable<Type> types = const [SelfDataErasureDto, _$SelfDataErasureDto];

  @override
  final String wireName = r'SelfDataErasureDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SelfDataErasureDto object, {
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
    SelfDataErasureDto object, {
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
    required SelfDataErasureDtoBuilder result,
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
  SelfDataErasureDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SelfDataErasureDtoBuilder();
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
