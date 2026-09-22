//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'available_principal_response_dto.g.dart';

/// AvailablePrincipalResponseDto
///
/// Properties:
/// * [id] - Auth user identifier accepted by assign-principal
/// * [fullName]
/// * [email]
@BuiltValue()
abstract class AvailablePrincipalResponseDto
    implements
        Built<
          AvailablePrincipalResponseDto,
          AvailablePrincipalResponseDtoBuilder
        > {
  /// Auth user identifier accepted by assign-principal
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'full_name')
  String? get fullName;

  @BuiltValueField(wireName: r'email')
  String? get email;

  AvailablePrincipalResponseDto._();

  factory AvailablePrincipalResponseDto([
    void updates(AvailablePrincipalResponseDtoBuilder b),
  ]) = _$AvailablePrincipalResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AvailablePrincipalResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AvailablePrincipalResponseDto> get serializer =>
      _$AvailablePrincipalResponseDtoSerializer();
}

class _$AvailablePrincipalResponseDtoSerializer
    implements PrimitiveSerializer<AvailablePrincipalResponseDto> {
  @override
  final Iterable<Type> types = const [
    AvailablePrincipalResponseDto,
    _$AvailablePrincipalResponseDto,
  ];

  @override
  final String wireName = r'AvailablePrincipalResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AvailablePrincipalResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'full_name';
    yield object.fullName == null
        ? null
        : serializers.serialize(
            object.fullName,
            specifiedType: const FullType.nullable(String),
          );
    yield r'email';
    yield object.email == null
        ? null
        : serializers.serialize(
            object.email,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    AvailablePrincipalResponseDto object, {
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
    required AvailablePrincipalResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'full_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.fullName = valueDes;
          break;
        case r'email':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.email = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AvailablePrincipalResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AvailablePrincipalResponseDtoBuilder();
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
