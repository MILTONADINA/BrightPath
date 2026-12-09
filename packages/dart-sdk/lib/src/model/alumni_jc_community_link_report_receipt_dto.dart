//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_jc_community_link_report_receipt_dto.g.dart';

/// AlumniJcCommunityLinkReportReceiptDto
///
/// Properties:
/// * [reportId]
/// * [linkId]
/// * [exitPath]
@BuiltValue()
abstract class AlumniJcCommunityLinkReportReceiptDto
    implements
        Built<
          AlumniJcCommunityLinkReportReceiptDto,
          AlumniJcCommunityLinkReportReceiptDtoBuilder
        > {
  @BuiltValueField(wireName: r'report_id')
  String get reportId;

  @BuiltValueField(wireName: r'link_id')
  String get linkId;

  @BuiltValueField(wireName: r'exit_path')
  String get exitPath;

  AlumniJcCommunityLinkReportReceiptDto._();

  factory AlumniJcCommunityLinkReportReceiptDto([
    void updates(AlumniJcCommunityLinkReportReceiptDtoBuilder b),
  ]) = _$AlumniJcCommunityLinkReportReceiptDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniJcCommunityLinkReportReceiptDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniJcCommunityLinkReportReceiptDto> get serializer =>
      _$AlumniJcCommunityLinkReportReceiptDtoSerializer();
}

class _$AlumniJcCommunityLinkReportReceiptDtoSerializer
    implements PrimitiveSerializer<AlumniJcCommunityLinkReportReceiptDto> {
  @override
  final Iterable<Type> types = const [
    AlumniJcCommunityLinkReportReceiptDto,
    _$AlumniJcCommunityLinkReportReceiptDto,
  ];

  @override
  final String wireName = r'AlumniJcCommunityLinkReportReceiptDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniJcCommunityLinkReportReceiptDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'report_id';
    yield serializers.serialize(
      object.reportId,
      specifiedType: const FullType(String),
    );
    yield r'link_id';
    yield serializers.serialize(
      object.linkId,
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
    AlumniJcCommunityLinkReportReceiptDto object, {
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
    required AlumniJcCommunityLinkReportReceiptDtoBuilder result,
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
        case r'link_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.linkId = valueDes;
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
  AlumniJcCommunityLinkReportReceiptDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniJcCommunityLinkReportReceiptDtoBuilder();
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
