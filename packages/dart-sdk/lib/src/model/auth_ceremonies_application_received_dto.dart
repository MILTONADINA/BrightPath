//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'auth_ceremonies_application_received_dto.g.dart';

/// AuthCeremoniesApplicationReceivedDto
///
/// Properties:
/// * [received] - Always true; identical for duplicates
/// * [reference] - Reference of this submission
@BuiltValue()
abstract class AuthCeremoniesApplicationReceivedDto
    implements
        Built<
          AuthCeremoniesApplicationReceivedDto,
          AuthCeremoniesApplicationReceivedDtoBuilder
        > {
  /// Always true; identical for duplicates
  @BuiltValueField(wireName: r'received')
  bool get received;

  /// Reference of this submission
  @BuiltValueField(wireName: r'reference')
  String get reference;

  AuthCeremoniesApplicationReceivedDto._();

  factory AuthCeremoniesApplicationReceivedDto([
    void updates(AuthCeremoniesApplicationReceivedDtoBuilder b),
  ]) = _$AuthCeremoniesApplicationReceivedDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AuthCeremoniesApplicationReceivedDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AuthCeremoniesApplicationReceivedDto> get serializer =>
      _$AuthCeremoniesApplicationReceivedDtoSerializer();
}

class _$AuthCeremoniesApplicationReceivedDtoSerializer
    implements PrimitiveSerializer<AuthCeremoniesApplicationReceivedDto> {
  @override
  final Iterable<Type> types = const [
    AuthCeremoniesApplicationReceivedDto,
    _$AuthCeremoniesApplicationReceivedDto,
  ];

  @override
  final String wireName = r'AuthCeremoniesApplicationReceivedDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AuthCeremoniesApplicationReceivedDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'received';
    yield serializers.serialize(
      object.received,
      specifiedType: const FullType(bool),
    );
    yield r'reference';
    yield serializers.serialize(
      object.reference,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AuthCeremoniesApplicationReceivedDto object, {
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
    required AuthCeremoniesApplicationReceivedDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'received':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.received = valueDes;
          break;
        case r'reference':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reference = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AuthCeremoniesApplicationReceivedDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AuthCeremoniesApplicationReceivedDtoBuilder();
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
