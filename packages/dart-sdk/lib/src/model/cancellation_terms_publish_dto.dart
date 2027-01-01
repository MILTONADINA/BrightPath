//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'cancellation_terms_publish_dto.g.dart';

/// CancellationTermsPublishDto
///
/// Properties:
/// * [reviewedVersion] - The version the publisher read
@BuiltValue()
abstract class CancellationTermsPublishDto
    implements
        Built<CancellationTermsPublishDto, CancellationTermsPublishDtoBuilder> {
  /// The version the publisher read
  @BuiltValueField(wireName: r'reviewed_version')
  num get reviewedVersion;

  CancellationTermsPublishDto._();

  factory CancellationTermsPublishDto(
          [void updates(CancellationTermsPublishDtoBuilder b)]) =
      _$CancellationTermsPublishDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CancellationTermsPublishDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CancellationTermsPublishDto> get serializer =>
      _$CancellationTermsPublishDtoSerializer();
}

class _$CancellationTermsPublishDtoSerializer
    implements PrimitiveSerializer<CancellationTermsPublishDto> {
  @override
  final Iterable<Type> types = const [
    CancellationTermsPublishDto,
    _$CancellationTermsPublishDto
  ];

  @override
  final String wireName = r'CancellationTermsPublishDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CancellationTermsPublishDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'reviewed_version';
    yield serializers.serialize(
      object.reviewedVersion,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CancellationTermsPublishDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required CancellationTermsPublishDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'reviewed_version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.reviewedVersion = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CancellationTermsPublishDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CancellationTermsPublishDtoBuilder();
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
