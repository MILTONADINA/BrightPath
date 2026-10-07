//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'bff_invitation_preview_dto.g.dart';

/// BffInvitationPreviewDto
///
/// Properties:
/// * [token]
@BuiltValue()
abstract class BffInvitationPreviewDto
    implements Built<BffInvitationPreviewDto, BffInvitationPreviewDtoBuilder> {
  @BuiltValueField(wireName: r'token')
  String get token;

  BffInvitationPreviewDto._();

  factory BffInvitationPreviewDto([
    void updates(BffInvitationPreviewDtoBuilder b),
  ]) = _$BffInvitationPreviewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(BffInvitationPreviewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<BffInvitationPreviewDto> get serializer =>
      _$BffInvitationPreviewDtoSerializer();
}

class _$BffInvitationPreviewDtoSerializer
    implements PrimitiveSerializer<BffInvitationPreviewDto> {
  @override
  final Iterable<Type> types = const [
    BffInvitationPreviewDto,
    _$BffInvitationPreviewDto,
  ];

  @override
  final String wireName = r'BffInvitationPreviewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    BffInvitationPreviewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'token';
    yield serializers.serialize(
      object.token,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    BffInvitationPreviewDto object, {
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
    required BffInvitationPreviewDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'token':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.token = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  BffInvitationPreviewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = BffInvitationPreviewDtoBuilder();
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
