//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_feedback_grant_view_dto.g.dart';

/// AlumniFeedbackGrantViewDto
///
/// Properties:
/// * [grantId]
/// * [receiptId]
/// * [version]
/// * [audience]
@BuiltValue()
abstract class AlumniFeedbackGrantViewDto
    implements
        Built<AlumniFeedbackGrantViewDto, AlumniFeedbackGrantViewDtoBuilder> {
  @BuiltValueField(wireName: r'grantId')
  String get grantId;

  @BuiltValueField(wireName: r'receiptId')
  String get receiptId;

  @BuiltValueField(wireName: r'version')
  num get version;

  @BuiltValueField(wireName: r'audience')
  String get audience;

  AlumniFeedbackGrantViewDto._();

  factory AlumniFeedbackGrantViewDto(
          [void updates(AlumniFeedbackGrantViewDtoBuilder b)]) =
      _$AlumniFeedbackGrantViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniFeedbackGrantViewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniFeedbackGrantViewDto> get serializer =>
      _$AlumniFeedbackGrantViewDtoSerializer();
}

class _$AlumniFeedbackGrantViewDtoSerializer
    implements PrimitiveSerializer<AlumniFeedbackGrantViewDto> {
  @override
  final Iterable<Type> types = const [
    AlumniFeedbackGrantViewDto,
    _$AlumniFeedbackGrantViewDto
  ];

  @override
  final String wireName = r'AlumniFeedbackGrantViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniFeedbackGrantViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'grantId';
    yield serializers.serialize(
      object.grantId,
      specifiedType: const FullType(String),
    );
    yield r'receiptId';
    yield serializers.serialize(
      object.receiptId,
      specifiedType: const FullType(String),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
    yield r'audience';
    yield serializers.serialize(
      object.audience,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniFeedbackGrantViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required AlumniFeedbackGrantViewDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'grantId':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.grantId = valueDes;
          break;
        case r'receiptId':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.receiptId = valueDes;
          break;
        case r'version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.version = valueDes;
          break;
        case r'audience':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.audience = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniFeedbackGrantViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniFeedbackGrantViewDtoBuilder();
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
