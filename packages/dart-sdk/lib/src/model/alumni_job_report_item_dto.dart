//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_job_report_item_dto.g.dart';

/// AlumniJobReportItemDto
///
/// Properties:
/// * [id]
/// * [postingId]
/// * [reporterRef] - Per-posting reporter pseudonym; not linkable to a person or across postings
/// * [reason]
/// * [reportedAt]
@BuiltValue()
abstract class AlumniJobReportItemDto
    implements Built<AlumniJobReportItemDto, AlumniJobReportItemDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'posting_id')
  String get postingId;

  /// Per-posting reporter pseudonym; not linkable to a person or across postings
  @BuiltValueField(wireName: r'reporter_ref')
  String get reporterRef;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  @BuiltValueField(wireName: r'reported_at')
  DateTime get reportedAt;

  AlumniJobReportItemDto._();

  factory AlumniJobReportItemDto([
    void updates(AlumniJobReportItemDtoBuilder b),
  ]) = _$AlumniJobReportItemDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniJobReportItemDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniJobReportItemDto> get serializer =>
      _$AlumniJobReportItemDtoSerializer();
}

class _$AlumniJobReportItemDtoSerializer
    implements PrimitiveSerializer<AlumniJobReportItemDto> {
  @override
  final Iterable<Type> types = const [
    AlumniJobReportItemDto,
    _$AlumniJobReportItemDto,
  ];

  @override
  final String wireName = r'AlumniJobReportItemDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniJobReportItemDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'posting_id';
    yield serializers.serialize(
      object.postingId,
      specifiedType: const FullType(String),
    );
    yield r'reporter_ref';
    yield serializers.serialize(
      object.reporterRef,
      specifiedType: const FullType(String),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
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
    AlumniJobReportItemDto object, {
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
    required AlumniJobReportItemDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'posting_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.postingId = valueDes;
          break;
        case r'reporter_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reporterRef = valueDes;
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
  AlumniJobReportItemDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniJobReportItemDtoBuilder();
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
