//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'comm_moderation_case_summary_dto.g.dart';

/// CommModerationCaseSummaryDto
///
/// Properties:
/// * [reportId] - Case reference
/// * [state] - State derived from the append-only steps
/// * [purpose]
/// * [reasonCode]
/// * [evidenceDigest] - Digest of the reported content; the content itself is not returned
/// * [reportedAt]
@BuiltValue()
abstract class CommModerationCaseSummaryDto
    implements
        Built<
          CommModerationCaseSummaryDto,
          CommModerationCaseSummaryDtoBuilder
        > {
  /// Case reference
  @BuiltValueField(wireName: r'report_id')
  String get reportId;

  /// State derived from the append-only steps
  @BuiltValueField(wireName: r'state')
  String get state;

  @BuiltValueField(wireName: r'purpose')
  String get purpose;

  @BuiltValueField(wireName: r'reason_code')
  String get reasonCode;

  /// Digest of the reported content; the content itself is not returned
  @BuiltValueField(wireName: r'evidence_digest')
  String get evidenceDigest;

  @BuiltValueField(wireName: r'reported_at')
  DateTime get reportedAt;

  CommModerationCaseSummaryDto._();

  factory CommModerationCaseSummaryDto([
    void updates(CommModerationCaseSummaryDtoBuilder b),
  ]) = _$CommModerationCaseSummaryDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CommModerationCaseSummaryDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CommModerationCaseSummaryDto> get serializer =>
      _$CommModerationCaseSummaryDtoSerializer();
}

class _$CommModerationCaseSummaryDtoSerializer
    implements PrimitiveSerializer<CommModerationCaseSummaryDto> {
  @override
  final Iterable<Type> types = const [
    CommModerationCaseSummaryDto,
    _$CommModerationCaseSummaryDto,
  ];

  @override
  final String wireName = r'CommModerationCaseSummaryDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CommModerationCaseSummaryDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'report_id';
    yield serializers.serialize(
      object.reportId,
      specifiedType: const FullType(String),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(String),
    );
    yield r'purpose';
    yield serializers.serialize(
      object.purpose,
      specifiedType: const FullType(String),
    );
    yield r'reason_code';
    yield serializers.serialize(
      object.reasonCode,
      specifiedType: const FullType(String),
    );
    yield r'evidence_digest';
    yield serializers.serialize(
      object.evidenceDigest,
      specifiedType: const FullType(String),
    );
    yield r'reported_at';
    yield serializers.serialize(
      object.reportedAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CommModerationCaseSummaryDto object, {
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
    required CommModerationCaseSummaryDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'report_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reportId = valueDes;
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
        case r'purpose':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.purpose = valueDes;
          break;
        case r'reason_code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reasonCode = valueDes;
          break;
        case r'evidence_digest':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.evidenceDigest = valueDes;
          break;
        case r'reported_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.reportedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CommModerationCaseSummaryDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CommModerationCaseSummaryDtoBuilder();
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
