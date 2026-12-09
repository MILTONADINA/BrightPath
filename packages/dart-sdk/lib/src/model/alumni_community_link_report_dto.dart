//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_community_link_report_dto.g.dart';

/// AlumniCommunityLinkReportDto
///
/// Properties:
/// * [intentId] - Client intent id (idempotency)
/// * [reason]
@BuiltValue()
abstract class AlumniCommunityLinkReportDto
    implements
        Built<
          AlumniCommunityLinkReportDto,
          AlumniCommunityLinkReportDtoBuilder
        > {
  /// Client intent id (idempotency)
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  AlumniCommunityLinkReportDto._();

  factory AlumniCommunityLinkReportDto([
    void updates(AlumniCommunityLinkReportDtoBuilder b),
  ]) = _$AlumniCommunityLinkReportDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniCommunityLinkReportDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniCommunityLinkReportDto> get serializer =>
      _$AlumniCommunityLinkReportDtoSerializer();
}

class _$AlumniCommunityLinkReportDtoSerializer
    implements PrimitiveSerializer<AlumniCommunityLinkReportDto> {
  @override
  final Iterable<Type> types = const [
    AlumniCommunityLinkReportDto,
    _$AlumniCommunityLinkReportDto,
  ];

  @override
  final String wireName = r'AlumniCommunityLinkReportDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniCommunityLinkReportDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniCommunityLinkReportDto object, {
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
    required AlumniCommunityLinkReportDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reason = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniCommunityLinkReportDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniCommunityLinkReportDtoBuilder();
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
