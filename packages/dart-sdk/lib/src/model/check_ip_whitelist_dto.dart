//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'check_ip_whitelist_dto.g.dart';

/// CheckIpWhitelistDto
///
/// Properties:
/// * [ip] - IP address to check
@BuiltValue()
abstract class CheckIpWhitelistDto
    implements Built<CheckIpWhitelistDto, CheckIpWhitelistDtoBuilder> {
  /// IP address to check
  @BuiltValueField(wireName: r'ip')
  String get ip;

  CheckIpWhitelistDto._();

  factory CheckIpWhitelistDto([void updates(CheckIpWhitelistDtoBuilder b)]) =
      _$CheckIpWhitelistDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CheckIpWhitelistDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CheckIpWhitelistDto> get serializer =>
      _$CheckIpWhitelistDtoSerializer();
}

class _$CheckIpWhitelistDtoSerializer
    implements PrimitiveSerializer<CheckIpWhitelistDto> {
  @override
  final Iterable<Type> types = const [
    CheckIpWhitelistDto,
    _$CheckIpWhitelistDto,
  ];

  @override
  final String wireName = r'CheckIpWhitelistDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CheckIpWhitelistDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'ip';
    yield serializers.serialize(
      object.ip,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CheckIpWhitelistDto object, {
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
    required CheckIpWhitelistDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'ip':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.ip = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CheckIpWhitelistDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CheckIpWhitelistDtoBuilder();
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
