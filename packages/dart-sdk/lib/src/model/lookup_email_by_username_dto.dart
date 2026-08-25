//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lookup_email_by_username_dto.g.dart';

/// LookupEmailByUsernameDto
///
/// Properties:
/// * [username] - Username to look up
/// * [tenantId] - Legacy client field; public lookup resolves only globally unambiguous usernames
@BuiltValue()
abstract class LookupEmailByUsernameDto
    implements
        Built<LookupEmailByUsernameDto, LookupEmailByUsernameDtoBuilder> {
  /// Username to look up
  @BuiltValueField(wireName: r'username')
  String get username;

  /// Legacy client field; public lookup resolves only globally unambiguous usernames
  @BuiltValueField(wireName: r'tenantId')
  String? get tenantId;

  LookupEmailByUsernameDto._();

  factory LookupEmailByUsernameDto([
    void updates(LookupEmailByUsernameDtoBuilder b),
  ]) = _$LookupEmailByUsernameDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LookupEmailByUsernameDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LookupEmailByUsernameDto> get serializer =>
      _$LookupEmailByUsernameDtoSerializer();
}

class _$LookupEmailByUsernameDtoSerializer
    implements PrimitiveSerializer<LookupEmailByUsernameDto> {
  @override
  final Iterable<Type> types = const [
    LookupEmailByUsernameDto,
    _$LookupEmailByUsernameDto,
  ];

  @override
  final String wireName = r'LookupEmailByUsernameDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LookupEmailByUsernameDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'username';
    yield serializers.serialize(
      object.username,
      specifiedType: const FullType(String),
    );
    if (object.tenantId != null) {
      yield r'tenantId';
      yield serializers.serialize(
        object.tenantId,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    LookupEmailByUsernameDto object, {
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
    required LookupEmailByUsernameDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'username':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.username = valueDes;
          break;
        case r'tenantId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.tenantId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LookupEmailByUsernameDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LookupEmailByUsernameDtoBuilder();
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
