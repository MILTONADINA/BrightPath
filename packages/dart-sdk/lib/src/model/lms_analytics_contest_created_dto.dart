//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_analytics_contest_created_dto.g.dart';

/// LmsAnalyticsContestCreatedDto
///
/// Properties:
/// * [contestId]
@BuiltValue()
abstract class LmsAnalyticsContestCreatedDto
    implements
        Built<
          LmsAnalyticsContestCreatedDto,
          LmsAnalyticsContestCreatedDtoBuilder
        > {
  @BuiltValueField(wireName: r'contestId')
  String get contestId;

  LmsAnalyticsContestCreatedDto._();

  factory LmsAnalyticsContestCreatedDto([
    void updates(LmsAnalyticsContestCreatedDtoBuilder b),
  ]) = _$LmsAnalyticsContestCreatedDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsAnalyticsContestCreatedDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsAnalyticsContestCreatedDto> get serializer =>
      _$LmsAnalyticsContestCreatedDtoSerializer();
}

class _$LmsAnalyticsContestCreatedDtoSerializer
    implements PrimitiveSerializer<LmsAnalyticsContestCreatedDto> {
  @override
  final Iterable<Type> types = const [
    LmsAnalyticsContestCreatedDto,
    _$LmsAnalyticsContestCreatedDto,
  ];

  @override
  final String wireName = r'LmsAnalyticsContestCreatedDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsAnalyticsContestCreatedDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'contestId';
    yield serializers.serialize(
      object.contestId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsAnalyticsContestCreatedDto object, {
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
    required LmsAnalyticsContestCreatedDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'contestId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.contestId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsAnalyticsContestCreatedDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsAnalyticsContestCreatedDtoBuilder();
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
