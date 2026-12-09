//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'publish_fee_policy_dto.g.dart';

/// PublishFeePolicyDto
///
/// Properties:
/// * [expectedRevision] - Draft revision being published. Publishing freezes exactly this revision.
@BuiltValue()
abstract class PublishFeePolicyDto
    implements Built<PublishFeePolicyDto, PublishFeePolicyDtoBuilder> {
  /// Draft revision being published. Publishing freezes exactly this revision.
  @BuiltValueField(wireName: r'expected_revision')
  int get expectedRevision;

  PublishFeePolicyDto._();

  factory PublishFeePolicyDto([void updates(PublishFeePolicyDtoBuilder b)]) =
      _$PublishFeePolicyDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PublishFeePolicyDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PublishFeePolicyDto> get serializer =>
      _$PublishFeePolicyDtoSerializer();
}

class _$PublishFeePolicyDtoSerializer
    implements PrimitiveSerializer<PublishFeePolicyDto> {
  @override
  final Iterable<Type> types = const [
    PublishFeePolicyDto,
    _$PublishFeePolicyDto,
  ];

  @override
  final String wireName = r'PublishFeePolicyDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PublishFeePolicyDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'expected_revision';
    yield serializers.serialize(
      object.expectedRevision,
      specifiedType: const FullType(int),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PublishFeePolicyDto object, {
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
    required PublishFeePolicyDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'expected_revision':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(int),
          ) as int;
          result.expectedRevision = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PublishFeePolicyDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PublishFeePolicyDtoBuilder();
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
