//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'activity_result_correction_view_dto.g.dart';

/// ActivityResultCorrectionViewDto
///
/// Properties:
/// * [resultId]
/// * [version]
/// * [correctsVersion]
@BuiltValue()
abstract class ActivityResultCorrectionViewDto
    implements
        Built<
          ActivityResultCorrectionViewDto,
          ActivityResultCorrectionViewDtoBuilder
        > {
  @BuiltValueField(wireName: r'result_id')
  String get resultId;

  @BuiltValueField(wireName: r'version')
  int get version;

  @BuiltValueField(wireName: r'corrects_version')
  int get correctsVersion;

  ActivityResultCorrectionViewDto._();

  factory ActivityResultCorrectionViewDto([
    void updates(ActivityResultCorrectionViewDtoBuilder b),
  ]) = _$ActivityResultCorrectionViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ActivityResultCorrectionViewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ActivityResultCorrectionViewDto> get serializer =>
      _$ActivityResultCorrectionViewDtoSerializer();
}

class _$ActivityResultCorrectionViewDtoSerializer
    implements PrimitiveSerializer<ActivityResultCorrectionViewDto> {
  @override
  final Iterable<Type> types = const [
    ActivityResultCorrectionViewDto,
    _$ActivityResultCorrectionViewDto,
  ];

  @override
  final String wireName = r'ActivityResultCorrectionViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ActivityResultCorrectionViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'result_id';
    yield serializers.serialize(
      object.resultId,
      specifiedType: const FullType(String),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(int),
    );
    yield r'corrects_version';
    yield serializers.serialize(
      object.correctsVersion,
      specifiedType: const FullType(int),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ActivityResultCorrectionViewDto object, {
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
    required ActivityResultCorrectionViewDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'result_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.resultId = valueDes;
          break;
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.version = valueDes;
          break;
        case r'corrects_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.correctsVersion = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ActivityResultCorrectionViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ActivityResultCorrectionViewDtoBuilder();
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
