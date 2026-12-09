//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'feature96_invitation_preview_dto.g.dart';

/// Feature96InvitationPreviewDto
///
/// Properties:
/// * [token] - Invitation token from the e-mailed link
@BuiltValue()
abstract class Feature96InvitationPreviewDto
    implements
        Built<
          Feature96InvitationPreviewDto,
          Feature96InvitationPreviewDtoBuilder
        > {
  /// Invitation token from the e-mailed link
  @BuiltValueField(wireName: r'token')
  String get token;

  Feature96InvitationPreviewDto._();

  factory Feature96InvitationPreviewDto([
    void updates(Feature96InvitationPreviewDtoBuilder b),
  ]) = _$Feature96InvitationPreviewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(Feature96InvitationPreviewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<Feature96InvitationPreviewDto> get serializer =>
      _$Feature96InvitationPreviewDtoSerializer();
}

class _$Feature96InvitationPreviewDtoSerializer
    implements PrimitiveSerializer<Feature96InvitationPreviewDto> {
  @override
  final Iterable<Type> types = const [
    Feature96InvitationPreviewDto,
    _$Feature96InvitationPreviewDto,
  ];

  @override
  final String wireName = r'Feature96InvitationPreviewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    Feature96InvitationPreviewDto object, {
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
    Feature96InvitationPreviewDto object, {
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
    required Feature96InvitationPreviewDtoBuilder result,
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
  Feature96InvitationPreviewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = Feature96InvitationPreviewDtoBuilder();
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
