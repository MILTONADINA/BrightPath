//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_jc_community_link_withdrawn_dto.g.dart';

/// AlumniJcCommunityLinkWithdrawnDto
///
/// Properties:
/// * [linkId]
/// * [state]
/// * [exitPath]
@BuiltValue()
abstract class AlumniJcCommunityLinkWithdrawnDto
    implements
        Built<
          AlumniJcCommunityLinkWithdrawnDto,
          AlumniJcCommunityLinkWithdrawnDtoBuilder
        > {
  @BuiltValueField(wireName: r'link_id')
  String get linkId;

  @BuiltValueField(wireName: r'state')
  String get state;

  @BuiltValueField(wireName: r'exit_path')
  String get exitPath;

  AlumniJcCommunityLinkWithdrawnDto._();

  factory AlumniJcCommunityLinkWithdrawnDto([
    void updates(AlumniJcCommunityLinkWithdrawnDtoBuilder b),
  ]) = _$AlumniJcCommunityLinkWithdrawnDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniJcCommunityLinkWithdrawnDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniJcCommunityLinkWithdrawnDto> get serializer =>
      _$AlumniJcCommunityLinkWithdrawnDtoSerializer();
}

class _$AlumniJcCommunityLinkWithdrawnDtoSerializer
    implements PrimitiveSerializer<AlumniJcCommunityLinkWithdrawnDto> {
  @override
  final Iterable<Type> types = const [
    AlumniJcCommunityLinkWithdrawnDto,
    _$AlumniJcCommunityLinkWithdrawnDto,
  ];

  @override
  final String wireName = r'AlumniJcCommunityLinkWithdrawnDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniJcCommunityLinkWithdrawnDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'link_id';
    yield serializers.serialize(
      object.linkId,
      specifiedType: const FullType(String),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(String),
    );
    yield r'exit_path';
    yield serializers.serialize(
      object.exitPath,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniJcCommunityLinkWithdrawnDto object, {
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
    required AlumniJcCommunityLinkWithdrawnDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'link_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.linkId = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.state = valueDes;
          break;
        case r'exit_path':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.exitPath = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniJcCommunityLinkWithdrawnDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniJcCommunityLinkWithdrawnDtoBuilder();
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
