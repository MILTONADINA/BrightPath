//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'appoint_examiner_dto.g.dart';

/// AppointExaminerDto
///
/// Properties:
/// * [intentId] - Idempotency key
/// * [examinerId] - Examiner being appointed
/// * [external_] - Whether the examiner is external to the school
@BuiltValue()
abstract class AppointExaminerDto
    implements Built<AppointExaminerDto, AppointExaminerDtoBuilder> {
  /// Idempotency key
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Examiner being appointed
  @BuiltValueField(wireName: r'examiner_id')
  String get examinerId;

  /// Whether the examiner is external to the school
  @BuiltValueField(wireName: r'external')
  bool get external_;

  AppointExaminerDto._();

  factory AppointExaminerDto([void updates(AppointExaminerDtoBuilder b)]) =
      _$AppointExaminerDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AppointExaminerDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AppointExaminerDto> get serializer =>
      _$AppointExaminerDtoSerializer();
}

class _$AppointExaminerDtoSerializer
    implements PrimitiveSerializer<AppointExaminerDto> {
  @override
  final Iterable<Type> types = const [AppointExaminerDto, _$AppointExaminerDto];

  @override
  final String wireName = r'AppointExaminerDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AppointExaminerDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'examiner_id';
    yield serializers.serialize(
      object.examinerId,
      specifiedType: const FullType(String),
    );
    yield r'external';
    yield serializers.serialize(
      object.external_,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AppointExaminerDto object, {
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
    required AppointExaminerDtoBuilder result,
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
        case r'examiner_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.examinerId = valueDes;
          break;
        case r'external':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.external_ = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AppointExaminerDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AppointExaminerDtoBuilder();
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
