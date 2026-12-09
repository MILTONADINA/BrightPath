//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/alumni_jc_handoff_notice_text_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_jc_handoff_notice_dto.g.dart';

/// AlumniJcHandoffNoticeDto
///
/// Properties:
/// * [postingId]
/// * [company]
/// * [destinationHost]
/// * [notice]
/// * [collectsCv]
/// * [tracksApplication]
@BuiltValue()
abstract class AlumniJcHandoffNoticeDto
    implements
        Built<AlumniJcHandoffNoticeDto, AlumniJcHandoffNoticeDtoBuilder> {
  @BuiltValueField(wireName: r'posting_id')
  String get postingId;

  @BuiltValueField(wireName: r'company')
  String get company;

  @BuiltValueField(wireName: r'destination_host')
  String get destinationHost;

  @BuiltValueField(wireName: r'notice')
  AlumniJcHandoffNoticeTextDto get notice;

  @BuiltValueField(wireName: r'collects_cv')
  bool get collectsCv;

  @BuiltValueField(wireName: r'tracks_application')
  bool get tracksApplication;

  AlumniJcHandoffNoticeDto._();

  factory AlumniJcHandoffNoticeDto([
    void updates(AlumniJcHandoffNoticeDtoBuilder b),
  ]) = _$AlumniJcHandoffNoticeDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniJcHandoffNoticeDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniJcHandoffNoticeDto> get serializer =>
      _$AlumniJcHandoffNoticeDtoSerializer();
}

class _$AlumniJcHandoffNoticeDtoSerializer
    implements PrimitiveSerializer<AlumniJcHandoffNoticeDto> {
  @override
  final Iterable<Type> types = const [
    AlumniJcHandoffNoticeDto,
    _$AlumniJcHandoffNoticeDto,
  ];

  @override
  final String wireName = r'AlumniJcHandoffNoticeDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniJcHandoffNoticeDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'posting_id';
    yield serializers.serialize(
      object.postingId,
      specifiedType: const FullType(String),
    );
    yield r'company';
    yield serializers.serialize(
      object.company,
      specifiedType: const FullType(String),
    );
    yield r'destination_host';
    yield serializers.serialize(
      object.destinationHost,
      specifiedType: const FullType(String),
    );
    yield r'notice';
    yield serializers.serialize(
      object.notice,
      specifiedType: const FullType(AlumniJcHandoffNoticeTextDto),
    );
    yield r'collects_cv';
    yield serializers.serialize(
      object.collectsCv,
      specifiedType: const FullType(bool),
    );
    yield r'tracks_application';
    yield serializers.serialize(
      object.tracksApplication,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniJcHandoffNoticeDto object, {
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
    required AlumniJcHandoffNoticeDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'posting_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.postingId = valueDes;
          break;
        case r'company':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.company = valueDes;
          break;
        case r'destination_host':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.destinationHost = valueDes;
          break;
        case r'notice':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(AlumniJcHandoffNoticeTextDto),
                  )
                  as AlumniJcHandoffNoticeTextDto;
          result.notice.replace(valueDes);
          break;
        case r'collects_cv':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.collectsCv = valueDes;
          break;
        case r'tracks_application':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.tracksApplication = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniJcHandoffNoticeDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniJcHandoffNoticeDtoBuilder();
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
