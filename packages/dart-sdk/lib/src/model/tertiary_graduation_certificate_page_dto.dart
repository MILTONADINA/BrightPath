//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/tertiary_graduation_certificate_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_graduation_certificate_page_dto.g.dart';

/// TertiaryGraduationCertificatePageDto
///
/// Properties:
/// * [data]
/// * [nextCursor]
/// * [historyTruncated] - True when the bounded lineage read was cut; narrow the page to see all
@BuiltValue()
abstract class TertiaryGraduationCertificatePageDto
    implements
        Built<
          TertiaryGraduationCertificatePageDto,
          TertiaryGraduationCertificatePageDtoBuilder
        > {
  @BuiltValueField(wireName: r'data')
  BuiltList<TertiaryGraduationCertificateDto> get data;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  /// True when the bounded lineage read was cut; narrow the page to see all
  @BuiltValueField(wireName: r'history_truncated')
  bool get historyTruncated;

  TertiaryGraduationCertificatePageDto._();

  factory TertiaryGraduationCertificatePageDto([
    void updates(TertiaryGraduationCertificatePageDtoBuilder b),
  ]) = _$TertiaryGraduationCertificatePageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryGraduationCertificatePageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryGraduationCertificatePageDto> get serializer =>
      _$TertiaryGraduationCertificatePageDtoSerializer();
}

class _$TertiaryGraduationCertificatePageDtoSerializer
    implements PrimitiveSerializer<TertiaryGraduationCertificatePageDto> {
  @override
  final Iterable<Type> types = const [
    TertiaryGraduationCertificatePageDto,
    _$TertiaryGraduationCertificatePageDto,
  ];

  @override
  final String wireName = r'TertiaryGraduationCertificatePageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryGraduationCertificatePageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(TertiaryGraduationCertificateDto),
      ]),
    );
    yield r'next_cursor';
    yield object.nextCursor == null
        ? null
        : serializers.serialize(
            object.nextCursor,
            specifiedType: const FullType.nullable(String),
          );
    yield r'history_truncated';
    yield serializers.serialize(
      object.historyTruncated,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryGraduationCertificatePageDto object, {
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
    required TertiaryGraduationCertificatePageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'data':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(TertiaryGraduationCertificateDto),
                    ]),
                  )
                  as BuiltList<TertiaryGraduationCertificateDto>;
          result.data.replace(valueDes);
          break;
        case r'next_cursor':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.nextCursor = valueDes;
          break;
        case r'history_truncated':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.historyTruncated = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TertiaryGraduationCertificatePageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryGraduationCertificatePageDtoBuilder();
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
