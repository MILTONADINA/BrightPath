//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_onboard_binding_result_dto.g.dart';

/// AlumniOnboardBindingResultDto
///
/// Properties:
/// * [bindingId]
/// * [version]
@BuiltValue()
abstract class AlumniOnboardBindingResultDto
    implements
        Built<
          AlumniOnboardBindingResultDto,
          AlumniOnboardBindingResultDtoBuilder
        > {
  @BuiltValueField(wireName: r'binding_id')
  String get bindingId;

  @BuiltValueField(wireName: r'version')
  num get version;

  AlumniOnboardBindingResultDto._();

  factory AlumniOnboardBindingResultDto([
    void updates(AlumniOnboardBindingResultDtoBuilder b),
  ]) = _$AlumniOnboardBindingResultDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniOnboardBindingResultDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniOnboardBindingResultDto> get serializer =>
      _$AlumniOnboardBindingResultDtoSerializer();
}

class _$AlumniOnboardBindingResultDtoSerializer
    implements PrimitiveSerializer<AlumniOnboardBindingResultDto> {
  @override
  final Iterable<Type> types = const [
    AlumniOnboardBindingResultDto,
    _$AlumniOnboardBindingResultDto,
  ];

  @override
  final String wireName = r'AlumniOnboardBindingResultDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniOnboardBindingResultDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'binding_id';
    yield serializers.serialize(
      object.bindingId,
      specifiedType: const FullType(String),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniOnboardBindingResultDto object, {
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
    required AlumniOnboardBindingResultDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'binding_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.bindingId = valueDes;
          break;
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.version = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniOnboardBindingResultDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniOnboardBindingResultDtoBuilder();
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
