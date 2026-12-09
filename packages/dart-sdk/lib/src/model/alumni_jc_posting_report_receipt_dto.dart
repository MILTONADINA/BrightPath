//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_jc_posting_report_receipt_dto.g.dart';

/// AlumniJcPostingReportReceiptDto
///
/// Properties:
/// * [reportId]
/// * [postingId]
@BuiltValue()
abstract class AlumniJcPostingReportReceiptDto
    implements
        Built<
          AlumniJcPostingReportReceiptDto,
          AlumniJcPostingReportReceiptDtoBuilder
        > {
  @BuiltValueField(wireName: r'report_id')
  String get reportId;

  @BuiltValueField(wireName: r'posting_id')
  String get postingId;

  AlumniJcPostingReportReceiptDto._();

  factory AlumniJcPostingReportReceiptDto([
    void updates(AlumniJcPostingReportReceiptDtoBuilder b),
  ]) = _$AlumniJcPostingReportReceiptDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniJcPostingReportReceiptDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniJcPostingReportReceiptDto> get serializer =>
      _$AlumniJcPostingReportReceiptDtoSerializer();
}

class _$AlumniJcPostingReportReceiptDtoSerializer
    implements PrimitiveSerializer<AlumniJcPostingReportReceiptDto> {
  @override
  final Iterable<Type> types = const [
    AlumniJcPostingReportReceiptDto,
    _$AlumniJcPostingReportReceiptDto,
  ];

  @override
  final String wireName = r'AlumniJcPostingReportReceiptDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniJcPostingReportReceiptDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'report_id';
    yield serializers.serialize(
      object.reportId,
      specifiedType: const FullType(String),
    );
    yield r'posting_id';
    yield serializers.serialize(
      object.postingId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniJcPostingReportReceiptDto object, {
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
    required AlumniJcPostingReportReceiptDtoBuilder result,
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
        case r'posting_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.postingId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniJcPostingReportReceiptDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniJcPostingReportReceiptDtoBuilder();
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
