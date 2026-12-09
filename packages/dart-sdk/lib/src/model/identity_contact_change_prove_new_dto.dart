//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'identity_contact_change_prove_new_dto.g.dart';

/// IdentityContactChangeProveNewDto
///
/// Properties:
/// * [code] - Six-digit single-use code
/// * [newContact] - The same new contact given at start (matched by digest)
@BuiltValue()
abstract class IdentityContactChangeProveNewDto
    implements
        Built<
          IdentityContactChangeProveNewDto,
          IdentityContactChangeProveNewDtoBuilder
        > {
  /// Six-digit single-use code
  @BuiltValueField(wireName: r'code')
  String get code;

  /// The same new contact given at start (matched by digest)
  @BuiltValueField(wireName: r'new_contact')
  String get newContact;

  IdentityContactChangeProveNewDto._();

  factory IdentityContactChangeProveNewDto([
    void updates(IdentityContactChangeProveNewDtoBuilder b),
  ]) = _$IdentityContactChangeProveNewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(IdentityContactChangeProveNewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<IdentityContactChangeProveNewDto> get serializer =>
      _$IdentityContactChangeProveNewDtoSerializer();
}

class _$IdentityContactChangeProveNewDtoSerializer
    implements PrimitiveSerializer<IdentityContactChangeProveNewDto> {
  @override
  final Iterable<Type> types = const [
    IdentityContactChangeProveNewDto,
    _$IdentityContactChangeProveNewDto,
  ];

  @override
  final String wireName = r'IdentityContactChangeProveNewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    IdentityContactChangeProveNewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'code';
    yield serializers.serialize(
      object.code,
      specifiedType: const FullType(String),
    );
    yield r'new_contact';
    yield serializers.serialize(
      object.newContact,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    IdentityContactChangeProveNewDto object, {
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
    required IdentityContactChangeProveNewDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.code = valueDes;
          break;
        case r'new_contact':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.newContact = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  IdentityContactChangeProveNewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = IdentityContactChangeProveNewDtoBuilder();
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
