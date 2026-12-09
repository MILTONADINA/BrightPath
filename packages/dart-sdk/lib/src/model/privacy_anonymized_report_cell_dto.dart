//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'privacy_anonymized_report_cell_dto.g.dart';

/// PrivacyAnonymizedReportCellDto
///
/// Properties:
/// * [key]
/// * [count] - null when the cell is suppressed
/// * [suppressed]
@BuiltValue()
abstract class PrivacyAnonymizedReportCellDto
    implements
        Built<
          PrivacyAnonymizedReportCellDto,
          PrivacyAnonymizedReportCellDtoBuilder
        > {
  @BuiltValueField(wireName: r'key')
  String get key;

  /// null when the cell is suppressed
  @BuiltValueField(wireName: r'count')
  num? get count;

  @BuiltValueField(wireName: r'suppressed')
  bool get suppressed;

  PrivacyAnonymizedReportCellDto._();

  factory PrivacyAnonymizedReportCellDto([
    void updates(PrivacyAnonymizedReportCellDtoBuilder b),
  ]) = _$PrivacyAnonymizedReportCellDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PrivacyAnonymizedReportCellDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PrivacyAnonymizedReportCellDto> get serializer =>
      _$PrivacyAnonymizedReportCellDtoSerializer();
}

class _$PrivacyAnonymizedReportCellDtoSerializer
    implements PrimitiveSerializer<PrivacyAnonymizedReportCellDto> {
  @override
  final Iterable<Type> types = const [
    PrivacyAnonymizedReportCellDto,
    _$PrivacyAnonymizedReportCellDto,
  ];

  @override
  final String wireName = r'PrivacyAnonymizedReportCellDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PrivacyAnonymizedReportCellDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'key';
    yield serializers.serialize(
      object.key,
      specifiedType: const FullType(String),
    );
    yield r'count';
    yield object.count == null
        ? null
        : serializers.serialize(
            object.count,
            specifiedType: const FullType.nullable(num),
          );
    yield r'suppressed';
    yield serializers.serialize(
      object.suppressed,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PrivacyAnonymizedReportCellDto object, {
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
    required PrivacyAnonymizedReportCellDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'key':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.key = valueDes;
          break;
        case r'count':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(num),
                  )
                  as num?;
          if (valueDes == null) continue;
          result.count = valueDes;
          break;
        case r'suppressed':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.suppressed = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PrivacyAnonymizedReportCellDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PrivacyAnonymizedReportCellDtoBuilder();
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
