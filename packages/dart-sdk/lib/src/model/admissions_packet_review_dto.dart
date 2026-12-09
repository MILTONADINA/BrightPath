//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'admissions_packet_review_dto.g.dart';

/// AdmissionsPacketReviewDto
///
/// Properties:
/// * [reviewState]
/// * [sourceVersions]
/// * [createdAt]
@BuiltValue()
abstract class AdmissionsPacketReviewDto
    implements
        Built<AdmissionsPacketReviewDto, AdmissionsPacketReviewDtoBuilder> {
  @BuiltValueField(wireName: r'review_state')
  String get reviewState;

  @BuiltValueField(wireName: r'source_versions')
  BuiltMap<String, JsonObject?> get sourceVersions;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  AdmissionsPacketReviewDto._();

  factory AdmissionsPacketReviewDto([
    void updates(AdmissionsPacketReviewDtoBuilder b),
  ]) = _$AdmissionsPacketReviewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AdmissionsPacketReviewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AdmissionsPacketReviewDto> get serializer =>
      _$AdmissionsPacketReviewDtoSerializer();
}

class _$AdmissionsPacketReviewDtoSerializer
    implements PrimitiveSerializer<AdmissionsPacketReviewDto> {
  @override
  final Iterable<Type> types = const [
    AdmissionsPacketReviewDto,
    _$AdmissionsPacketReviewDto,
  ];

  @override
  final String wireName = r'AdmissionsPacketReviewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AdmissionsPacketReviewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'review_state';
    yield serializers.serialize(
      object.reviewState,
      specifiedType: const FullType(String),
    );
    yield r'source_versions';
    yield serializers.serialize(
      object.sourceVersions,
      specifiedType: const FullType(BuiltMap, [
        FullType(String),
        FullType.nullable(JsonObject),
      ]),
    );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AdmissionsPacketReviewDto object, {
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
    required AdmissionsPacketReviewDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'review_state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reviewState = valueDes;
          break;
        case r'source_versions':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltMap, [
                      FullType(String),
                      FullType.nullable(JsonObject),
                    ]),
                  )
                  as BuiltMap<String, JsonObject?>;
          result.sourceVersions.replace(valueDes);
          break;
        case r'created_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.createdAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AdmissionsPacketReviewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AdmissionsPacketReviewDtoBuilder();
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
