//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'provider_sandbox_record_view.g.dart';

/// ProviderSandboxRecordView
///
/// Properties:
/// * [id]
/// * [runId]
/// * [caseId]
/// * [environment]
/// * [expectedOutcome]
/// * [observedOutcome]
/// * [reasonClass]
/// * [matched]
/// * [realEffect]
/// * [recordedAt]
@BuiltValue()
abstract class ProviderSandboxRecordView
    implements
        Built<ProviderSandboxRecordView, ProviderSandboxRecordViewBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'run_id')
  String get runId;

  @BuiltValueField(wireName: r'case_id')
  String get caseId;

  @BuiltValueField(wireName: r'environment')
  String get environment;

  @BuiltValueField(wireName: r'expected_outcome')
  String get expectedOutcome;

  @BuiltValueField(wireName: r'observed_outcome')
  String get observedOutcome;

  @BuiltValueField(wireName: r'reason_class')
  String get reasonClass;

  @BuiltValueField(wireName: r'matched')
  bool get matched;

  @BuiltValueField(wireName: r'real_effect')
  bool get realEffect;

  @BuiltValueField(wireName: r'recorded_at')
  DateTime get recordedAt;

  ProviderSandboxRecordView._();

  factory ProviderSandboxRecordView([
    void updates(ProviderSandboxRecordViewBuilder b),
  ]) = _$ProviderSandboxRecordView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ProviderSandboxRecordViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ProviderSandboxRecordView> get serializer =>
      _$ProviderSandboxRecordViewSerializer();
}

class _$ProviderSandboxRecordViewSerializer
    implements PrimitiveSerializer<ProviderSandboxRecordView> {
  @override
  final Iterable<Type> types = const [
    ProviderSandboxRecordView,
    _$ProviderSandboxRecordView,
  ];

  @override
  final String wireName = r'ProviderSandboxRecordView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ProviderSandboxRecordView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'run_id';
    yield serializers.serialize(
      object.runId,
      specifiedType: const FullType(String),
    );
    yield r'case_id';
    yield serializers.serialize(
      object.caseId,
      specifiedType: const FullType(String),
    );
    yield r'environment';
    yield serializers.serialize(
      object.environment,
      specifiedType: const FullType(String),
    );
    yield r'expected_outcome';
    yield serializers.serialize(
      object.expectedOutcome,
      specifiedType: const FullType(String),
    );
    yield r'observed_outcome';
    yield serializers.serialize(
      object.observedOutcome,
      specifiedType: const FullType(String),
    );
    yield r'reason_class';
    yield serializers.serialize(
      object.reasonClass,
      specifiedType: const FullType(String),
    );
    yield r'matched';
    yield serializers.serialize(
      object.matched,
      specifiedType: const FullType(bool),
    );
    yield r'real_effect';
    yield serializers.serialize(
      object.realEffect,
      specifiedType: const FullType(bool),
    );
    yield r'recorded_at';
    yield serializers.serialize(
      object.recordedAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ProviderSandboxRecordView object, {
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
    required ProviderSandboxRecordViewBuilder result,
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
        case r'run_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.runId = valueDes;
          break;
        case r'case_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.caseId = valueDes;
          break;
        case r'environment':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.environment = valueDes;
          break;
        case r'expected_outcome':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.expectedOutcome = valueDes;
          break;
        case r'observed_outcome':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.observedOutcome = valueDes;
          break;
        case r'reason_class':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reasonClass = valueDes;
          break;
        case r'matched':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.matched = valueDes;
          break;
        case r'real_effect':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.realEffect = valueDes;
          break;
        case r'recorded_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.recordedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ProviderSandboxRecordView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ProviderSandboxRecordViewBuilder();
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
